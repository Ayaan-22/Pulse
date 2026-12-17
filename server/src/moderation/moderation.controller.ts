import type { AuthenticatedRequest } from '../auth/identity';
import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ModeratorGuard } from './guards/moderator.guard';
import { AdminGuard } from './guards/admin.guard';
import { ModerationService } from './moderation.service';
import { CreateReportDto } from './dto/create-report.dto';
import { BanUserDto } from './dto/ban-user.dto';
import { MuteUserDto } from './dto/mute-user.dto';
import { ReportStatus } from './schemas/report.schema';

@Controller('moderation')
export class ModerationController {
  constructor(private readonly moderationService: ModerationService) {}

  // Reporting endpoints
  @Post('reports')
  @UseGuards(AuthGuard('jwt'))
  async createReport(
    @Body() createReportDto: CreateReportDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.moderationService.createReport(
      createReportDto,
      req.user.userId,
    );
  }

  @Get('reports')
  @UseGuards(AuthGuard('jwt'), ModeratorGuard)
  async getReports(
    @Query('status') status?: ReportStatus,
    @Query('limit') limit?: string,
    @Query('skip') skip?: string,
  ) {
    return this.moderationService.getAllReports(
      status,
      limit ? parseInt(limit) : 50,
      skip ? parseInt(skip) : 0,
    );
  }

  @Get('reports/user/:userId')
  @UseGuards(AuthGuard('jwt'), ModeratorGuard)
  async getUserReports(@Param('userId') userId: string) {
    return this.moderationService.getUserReports(userId);
  }

  @Patch('reports/:id/status')
  @UseGuards(AuthGuard('jwt'), ModeratorGuard)
  async updateReportStatus(
    @Param('id') id: string,
    @Body() body: { status: ReportStatus; notes?: string },
    @Request() req: AuthenticatedRequest,
  ) {
    return this.moderationService.updateReportStatus(
      id,
      body.status,
      req.user.userId,
      body.notes,
    );
  }

  // Ban endpoints
  @Post('bans')
  @UseGuards(AuthGuard('jwt'), AdminGuard)
  async banUser(
    @Body() banUserDto: BanUserDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.moderationService.banUser(banUserDto, req.user.userId);
  }

  @Delete('bans/user/:userId')
  @UseGuards(AuthGuard('jwt'), AdminGuard)
  async unbanUser(
    @Param('userId') userId: string,
    @Request() req: AuthenticatedRequest,
  ) {
    await this.moderationService.unbanUser(userId, req.user.userId);
    return { message: 'User unbanned successfully' };
  }

  @Get('bans/user/:userId')
  @UseGuards(AuthGuard('jwt'), ModeratorGuard)
  async getUserBan(@Param('userId') userId: string) {
    return this.moderationService.getUserBan(userId);
  }

  @Get('bans/check/:userId')
  @UseGuards(AuthGuard('jwt'))
  async checkBan(@Param('userId') userId: string) {
    const isBanned = await this.moderationService.isUserBanned(userId);
    return { isBanned };
  }

  // Mute endpoints
  @Post('mutes')
  @UseGuards(AuthGuard('jwt'), ModeratorGuard)
  async muteUser(
    @Body() muteUserDto: MuteUserDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.moderationService.muteUser(muteUserDto, req.user.userId);
  }

  @Delete('mutes/user/:userId')
  @UseGuards(AuthGuard('jwt'), ModeratorGuard)
  async unmuteUser(
    @Param('userId') userId: string,
    @Query('conversationId') conversationId?: string,
  ) {
    await this.moderationService.unmuteUser(userId, conversationId);
    return { message: 'User unmuted successfully' };
  }

  @Get('mutes/check/:userId')
  @UseGuards(AuthGuard('jwt'))
  async checkMute(
    @Param('userId') userId: string,
    @Query('conversationId') conversationId?: string,
  ) {
    const isMuted = await this.moderationService.isUserMuted(
      userId,
      conversationId,
    );
    return { isMuted };
  }

  // Statistics
  @Get('stats')
  @UseGuards(AuthGuard('jwt'), ModeratorGuard)
  async getStats() {
    return this.moderationService.getModerationStats();
  }
}
