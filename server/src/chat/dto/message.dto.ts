import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsMongoId,
  IsString,
  IsUUID,
  Matches,
  IsOptional,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class EditMessageDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Matches(/\S/, { message: 'Message is empty' })
  @MaxLength(8000)
  content: string;
}

export class ReactToMessageDto {
  @IsString()
  @Matches(/\S/)
  @MaxLength(32)
  emoji: string;
}

export class ForwardMessageDto {
  @IsMongoId()
  conversationId: string;
}

export class SendMessageDto extends EditMessageDto {
  @IsMongoId()
  conversationId: string;

  @IsIn(['text', 'image', 'video', 'audio', 'file'])
  type: string;

  @IsOptional()
  @IsMongoId()
  replyTo?: string;

  @IsOptional()
  @IsBoolean()
  isEncrypted?: boolean;

  @ValidateIf(
    (body: SendMessageDto) =>
      body.isEncrypted || body.encryptedContent !== undefined,
  )
  @Matches(/^[A-Za-z0-9+/]+={0,2}$/)
  @MaxLength(50000)
  encryptedContent?: string;

  @ValidateIf(
    (body: SendMessageDto) =>
      body.isEncrypted || body.encryptionIv !== undefined,
  )
  @Matches(/^[A-Za-z0-9+/]+={0,2}$/)
  @MaxLength(64)
  encryptionIv?: string;

  @ValidateIf(
    (body: SendMessageDto) =>
      body.isEncrypted || body.encryptionTag !== undefined,
  )
  @Matches(/^[A-Za-z0-9+/]+={0,2}$/)
  @MaxLength(64)
  encryptionTag?: string;

  @IsOptional()
  @IsIn(['AES-GCM', 'aes-gcm', 'aes-256-gcm'])
  encryptionAlgorithm?: string;

  @IsOptional()
  @IsBoolean()
  announcement?: boolean;

  @IsOptional()
  @IsUUID('4')
  encryptionEpoch?: string;
}
