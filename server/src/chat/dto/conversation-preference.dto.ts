import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class ConversationPreferenceDto {
  @IsOptional()
  @IsBoolean()
  pinned?: boolean;

  @IsOptional()
  @IsBoolean()
  archived?: boolean;

  @IsOptional()
  @IsBoolean()
  muted?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  folder?: string;
}
