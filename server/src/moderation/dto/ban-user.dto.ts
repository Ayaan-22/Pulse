import {
  IsString,
  IsOptional,
  IsMongoId,
  IsDateString,
  MinLength,
} from 'class-validator';

export class BanUserDto {
  @IsMongoId()
  userId: string;

  @IsString()
  @MinLength(5)
  reason: string;

  @IsOptional()
  @IsDateString()
  expiresAt?: string; // ISO date string, null = permanent
}
