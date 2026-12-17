import type { AuthenticatedRequest } from '../auth/identity';
import {
  Controller,
  Put,
  BadRequestException,
  ConflictException,
  Body,
  Get,
  UseGuards,
  Request,
  Param,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { KeyExchangeService } from './key-exchange.service';
import { IsBase64, Length } from 'class-validator';
import { ECDH } from 'node:crypto';
import { Types } from 'mongoose';

class PublicKeyDto {
  @IsBase64()
  @Length(88, 88)
  publicKey: string;
}

@Controller('encryption')
@UseGuards(AuthGuard('jwt'))
export class EncryptionController {
  constructor(private keyExchangeService: KeyExchangeService) {}

  @Put('keys/me')
  async registerPublicKey(
    @Body() dto: PublicKeyDto,
    @Request() req: AuthenticatedRequest,
  ) {
    try {
      ECDH.convertKey(Buffer.from(dto.publicKey, 'base64'), 'prime256v1');
    } catch {
      throw new BadRequestException('Invalid P-256 public key');
    }
    if (
      !(await this.keyExchangeService.registerClientPublicKey(
        req.user.userId,
        dto.publicKey,
      ))
    ) {
      throw new ConflictException('Encryption keys belong to another browser');
    }
    return { publicKey: dto.publicKey };
  }

  @Get('keys/:userId')
  async getPublicKey(
    @Param('userId') userId: string,
    @Request() req: AuthenticatedRequest,
  ) {
    const targetUserId = userId === 'me' ? req.user.userId : userId;
    if (!Types.ObjectId.isValid(targetUserId))
      throw new BadRequestException('Invalid user ID');
    const publicKey =
      await this.keyExchangeService.getUserPublicKey(targetUserId);
    return { publicKey };
  }
}
