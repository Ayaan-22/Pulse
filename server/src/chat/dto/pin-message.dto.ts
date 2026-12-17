import { IsOptional, IsMongoId } from 'class-validator';

export class PinMessageDto {
  @IsOptional()
  @IsMongoId()
  messageId?: string; // omit to unpin
}
