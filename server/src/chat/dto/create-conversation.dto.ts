import {
  IsArray,
  ArrayMinSize,
  ArrayMaxSize,
  IsMongoId,
  MaxLength,
  IsBoolean,
  IsEnum,
  IsInt,
  Min,
  Max,
  IsObject,
  IsOptional,
  IsString,
} from 'class-validator';

export class CreateConversationDto {
  @IsEnum(['private', 'group'])
  type: 'private' | 'group';

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsMongoId({ each: true })
  participants: string[];

  @IsOptional()
  @IsString()
  @MaxLength(100)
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
