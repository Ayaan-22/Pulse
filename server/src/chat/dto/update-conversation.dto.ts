import {
  IsBoolean,
  MaxLength,
  Matches,
  IsInt,
  Min,
  Max,
  IsObject,
  IsOptional,
  IsString,
} from 'class-validator';

export class UpdateConversationDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Matches(/\S/, { message: 'Group name is required' })
  name?: string;

  @IsOptional()
  @IsString()
  groupImage?: string;

  @IsOptional()
  @IsBoolean()
  isEncrypted?: boolean;

  @IsOptional()
  @IsObject()
  groupKeys?: Record<string, string>;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(604800)
  selfDestructTimer?: number;

  @IsOptional()
  @IsBoolean()
  antiForwarding?: boolean;
}
