import { IsOptional, IsMongoId, IsDateString, IsString } from 'class-validator';

export class MuteUserDto {
  @IsMongoId()
  userId: string;

  @IsOptional()
  @IsMongoId()
  conversationId?: string; // null = global mute

  @IsOptional()
  @IsDateString()
  expiresAt?: string; // ISO date string, null = permanent

  @IsOptional()
  @IsString()
  reason?: string;
}
