import { GroupEncryptionService } from './group-encryption.service';
import { InstallGroupKeyDto } from './dto/group-key.dto';
import { ConversationPreferenceDto } from './dto/conversation-preference.dto';
import { CreatePollDto, VoteInPollDto } from './dto/poll.dto';
import type { AuthenticatedRequest } from '../auth/identity';
import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  DefaultValuePipe,
  ParseIntPipe,
  ParseBoolPipe,
  BadRequestException,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ChatService } from './chat.service';
import { ChatGateway } from './chat.gateway';
import { GroupCallService } from './group-call.service';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { UpdateConversationDto } from './dto/update-conversation.dto';
import { AddMemberDto } from './dto/add-member.dto';
import { SetRoleDto } from './dto/set-role.dto';
import { PinMessageDto } from './dto/pin-message.dto';
import {
  EditMessageDto,
  ReactToMessageDto,
  ForwardMessageDto,
  SendMessageDto,
} from './dto/message.dto';
import { AuthGuard } from '@nestjs/passport';

@UseGuards(AuthGuard('jwt'))
@Controller('chat')
export class ChatController {
  constructor(
    private readonly chatService: ChatService,
    private readonly chatGateway: ChatGateway,
    private readonly groupCalls: GroupCallService,
    private readonly groupEncryption: GroupEncryptionService,
  ) {}

  @Post('conversations')
  async createConversation(
    @Body() createConversationDto: CreateConversationDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const conversation = await this.chatService.createConversation(
      createConversationDto,
      req.user.userId,
    );
    await this.chatGateway.publishConversationEvent(
      conversation._id.toString(),
      'conversationChanged',
      {},
    );
    return conversation;
  }

  @Get('conversations')
  async getUserConversations(@Request() req: AuthenticatedRequest) {
    return this.chatService.getUserConversations(req.user.userId);
  }

  @Get('conversations/:id')
  async getConversation(
    @Param('id') id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.chatService.getConversation(id, req.user.userId);
  }

  @Patch('conversations/:id/preferences')
  async updatePreferences(
    @Param('id') id: string,
    @Body() dto: ConversationPreferenceDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const preferences = await this.chatService.updatePreferences(
      id,
      req.user.userId,
      dto,
    );
    this.chatGateway.server
      .to('user:' + req.user.userId)
      .emit('conversationChanged', {});
    return preferences;
  }

  @Patch('conversations/:id')
  async updateConversation(
    @Param('id') id: string,
    @Body() dto: UpdateConversationDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const conversation = await this.chatService.updateConversation(
      id,
      req.user.userId,
      dto,
    );
    await this.chatGateway.publishConversationEvent(
      id,
      'conversationChanged',
      {},
    );
    return conversation;
  }

  @Post('conversations/:id/members')
  async addMember(
    @Param('id') id: string,
    @Body() dto: AddMemberDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const conversation = await this.chatService.addMember(
      id,
      req.user.userId,
      dto.userId,
    );
    await this.chatGateway.publishConversationEvent(
      id,
      'conversationChanged',
      {},
    );
    return conversation;
  }

  @Delete('conversations/:id/members/:userId')
  async removeMember(
    @Param('id') id: string,
    @Param('userId') userId: string,
    @Request() req: AuthenticatedRequest,
  ) {
    const conversation = await this.chatService.removeMember(
      id,
      req.user.userId,
      userId,
    );
    await this.chatGateway.removeGroupCallMember(id, userId);
    await this.chatGateway.publishConversationEvent(
      id,
      'conversationChanged',
      {},
    );
    this.chatGateway.server
      .to('user:' + userId)
      .emit('conversationChanged', {});
    return conversation;
  }

  @Patch('conversations/:id/members/:userId/role')
  async setMemberRole(
    @Param('id') id: string,
    @Param('userId') userId: string,
    @Body() dto: SetRoleDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const conversation = await this.chatService.setMemberRole(
      id,
      req.user.userId,
      userId,
      dto.isAdmin,
    );
    await this.chatGateway.publishConversationEvent(
      id,
      'conversationChanged',
      {},
    );
    return conversation;
  }

  @Patch('conversations/:id/pin')
  async pinMessage(
    @Param('id') id: string,
    @Body() dto: PinMessageDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const conversation = await this.chatService.pinMessage(
      id,
      req.user.userId,
      dto.messageId,
    );
    await this.chatGateway.publishConversationEvent(
      id,
      'conversationChanged',
      {},
    );
    return conversation;
  }

  @Get('calls')
  getCalls(@Request() req: AuthenticatedRequest) {
    return this.chatService.getCallHistory(req.user.userId);
  }

  @Get('rtc-config')
  rtcConfig() {
    const configured = process.env.RTC_ICE_SERVERS;
    if (!configured) return { iceServers: undefined };
    try {
      const iceServers: unknown = JSON.parse(configured);
      if (!Array.isArray(iceServers)) throw new Error('Expected an array');
      return { iceServers: iceServers as unknown[] };
    } catch {
      throw new BadRequestException('WebRTC server configuration is invalid');
    }
  }

  @Get('conversations/:id/group-call')
  groupCallStatus(
    @Param('id') id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.groupCalls.status(id, req.user.userId);
  }

  @Get('starred')
  async getStarredMessages(@Request() req: AuthenticatedRequest) {
    return this.chatService.getStarredMessages(req.user.userId);
  }

  @Post('messages')
  async sendMessage(
    @Body() dto: SendMessageDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const message = await this.chatService.sendMessage({
      ...dto,
      senderId: req.user.userId,
    });
    if (message)
      await this.chatGateway.publishNewMessage(message, req.user.userId);
    return message;
  }

  @Get('conversations/:id/attachments')
  getAttachments(
    @Param('id') id: string,
    @Request() req: AuthenticatedRequest,
    @Query('before') before?: string,
  ) {
    return this.chatService.getAttachments(id, req.user.userId, before);
  }

  @Get('conversations/:id/encryption')
  encryptionSetup(
    @Param('id') id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.groupEncryption.setup(id, req.user.userId);
  }

  @Put('conversations/:id/encryption')
  async installGroupKey(
    @Param('id') id: string,
    @Body() dto: InstallGroupKeyDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const result = await this.groupEncryption.install(id, req.user.userId, dto);
    if (result.installed)
      await this.chatGateway.publishConversationEvent(
        id,
        'conversationChanged',
        {},
      );
    return result;
  }

  @Get('conversations/:id/encryption/:epoch')
  groupEnvelope(
    @Param('id') id: string,
    @Param('epoch') epoch: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.groupEncryption.envelope(id, epoch, req.user.userId);
  }

  @Post('conversations/:id/polls')
  async createPoll(
    @Param('id') id: string,
    @Body() dto: CreatePollDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const message = await this.chatService.createPoll(id, req.user.userId, dto);
    if (message)
      await this.chatGateway.publishNewMessage(message, req.user.userId);
    return message;
  }

  @Put('messages/:id/poll-vote')
  async voteInPoll(
    @Param('id') id: string,
    @Body() dto: VoteInPollDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const poll = await this.chatService.voteInPoll(
      id,
      req.user.userId,
      dto.options,
    );
    await this.chatGateway.publishConversationEvent(
      poll.conversationId,
      'pollUpdated',
      poll,
    );
    return poll;
  }

  @Post('conversations/:id/announcements')
  async announce(
    @Param('id') id: string,
    @Body() dto: EditMessageDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const message = await this.chatService.sendAnnouncement(
      id,
      req.user.userId,
      dto.content,
    );
    if (message)
      await this.chatGateway.publishNewMessage(message, req.user.userId);
    return message;
  }

  @Get('messages/:conversationId')
  async getMessages(
    @Param('conversationId') conversationId: string,
    @Request() req: AuthenticatedRequest,
    @Query('before') before?: string,
    @Query('at') at?: string,
    @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit = 50,
    @Query('includeCalls', new DefaultValuePipe(false), ParseBoolPipe)
    includeCalls = false,
  ) {
    if (limit < 1 || limit > 100)
      throw new BadRequestException('Limit must be between 1 and 100');
    return this.chatService.getMessages(
      conversationId,
      req.user.userId,
      before,
      limit,
      at,
      includeCalls,
    );
  }

  @Patch('messages/:id')
  async editMessage(
    @Param('id') id: string,
    @Body() editMessageDto: EditMessageDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const message = await this.chatService.editMessage(
      id,
      req.user.userId,
      editMessageDto.content,
    );
    await this.chatGateway.publishConversationEvent(
      message.conversationId.toString(),
      'messageEdited',
      {
        _id: message._id,
        content: message.content,
        editedAt: message.editedAt,
      },
    );
    return message;
  }

  @Delete('messages/:id')
  async deleteMessage(
    @Param('id') id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    const message = await this.chatService.deleteMessage(id, req.user.userId);
    await this.chatGateway.publishConversationEvent(
      message.conversationId.toString(),
      'messageDeleted',
      {
        messageId: id,
        deletedAt: message.deletedAt,
      },
    );
    return message;
  }

  @Post('messages/:id/react')
  async reactToMessage(
    @Param('id') id: string,
    @Body() reactDto: ReactToMessageDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const message = await this.chatService.reactToMessage(
      id,
      req.user.userId,
      reactDto.emoji,
    );
    await this.chatGateway.publishConversationEvent(
      message.conversationId.toString(),
      'messageReacted',
      {
        _id: message._id,
        reactions: message.reactions,
      },
    );
    return message;
  }

  @Post('messages/:id/forward')
  async forwardMessage(
    @Param('id') id: string,
    @Body() forwardDto: ForwardMessageDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const message = await this.chatService.forwardMessage(
      id,
      forwardDto.conversationId,
      req.user.userId,
    );
    if (message)
      await this.chatGateway.publishNewMessage(message, req.user.userId);
    return message;
  }

  @Post('messages/:id/star')
  async starMessage(
    @Param('id') id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.chatService.starMessage(id, req.user.userId);
  }

  @Delete('messages/:id/star')
  async unstarMessage(
    @Param('id') id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.chatService.unstarMessage(id, req.user.userId);
  }

  @Get('search')
  async searchMessages(
    @Query('q') query: string,
    @Query('type') type: string | undefined,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.chatService.searchMessages(query, req.user.userId, type);
  }
}
