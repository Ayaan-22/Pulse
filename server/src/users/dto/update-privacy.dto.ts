import {
  IsBoolean,
  IsInt,
  Min,
  Max,
  IsOptional,
  IsString,
  MinLength,
  MaxLength,
} from 'class-validator';

export class UpdatePrivacyDto {
  @IsOptional()
  @IsBoolean()
  isInvisible?: boolean;

  @IsOptional()
  @IsBoolean()
  hideLastSeen?: boolean;

  @IsOptional()
  @IsBoolean()
  showReadReceipts?: boolean;

  @IsOptional()
  @IsString()
  @MinLength(4)
  @MaxLength(6)
  chatLockPin?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  statusMessage?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10080)
  statusExpiry?: number; // Minutes
}
