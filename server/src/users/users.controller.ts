import { publicAccount } from './public-account';
import type { AuthenticatedRequest } from '../auth/identity';
import {
  Controller,
  Get,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { UsersService } from './users.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdatePrivacyDto } from './dto/update-privacy.dto';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @UseGuards(AuthGuard('jwt'))
  @Get('search')
  async search(@Query('q') query: string) {
    if (!query) return [];
    return this.usersService.search(query);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('me')
  async getCurrentUser(@Request() req: AuthenticatedRequest) {
    const user = await this.usersService.findById(req.user.userId);
    if (!user) {
      return null;
    }
    return publicAccount(user);
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch('me')
  async updateProfile(
    @Request() req: AuthenticatedRequest,
    @Body() dto: UpdateProfileDto,
  ) {
    const user = await this.usersService.updateProfile(req.user.userId, dto);
    if (!user) return null;
    return publicAccount(user);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get(':id')
  async getPublicProfile(@Param('id') id: string) {
    if (id === 'me' || id === 'search') return null; // avoid route collisions
    const profile = await this.usersService.getPublicProfile(id);
    if (!profile) return null;
    if (profile.isInvisible) profile.isOnline = false;
    if (profile.isInvisible || profile.hideLastSeen)
      profile.lastSeen = undefined;
    if (
      !profile.temporaryStatus ||
      profile.temporaryStatus.expiresAt <= new Date()
    )
      profile.temporaryStatus = undefined;
    delete profile.isInvisible;
    delete profile.hideLastSeen;
    return profile;
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch('me/privacy')
  async updatePrivacy(
    @Request() req: AuthenticatedRequest,
    @Body() dto: UpdatePrivacyDto,
  ) {
    const user = await this.usersService.updatePrivacy(req.user.userId, dto);
    if (!user) return null;
    return publicAccount(user);
  }
}
