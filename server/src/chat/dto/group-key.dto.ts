import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBase64,
  IsInt,
  IsMongoId,
  IsUUID,
  Length,
  Min,
  ValidateNested,
} from 'class-validator';

export class GroupEnvelopeDto {
  @IsMongoId()
  userId: string;

  @IsBase64()
  @Length(60, 60)
  encryptedContent: string;

  @IsBase64()
  @Length(16, 16)
  iv: string;

  @IsBase64()
  @Length(24, 24)
  tag: string;
}

export class InstallGroupKeyDto {
  @IsUUID('4')
  epoch: string;

  @IsInt()
  @Min(0)
  revision: number;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(250)
  @ValidateNested({ each: true })
  @Type(() => GroupEnvelopeDto)
  envelopes: GroupEnvelopeDto[];
}
