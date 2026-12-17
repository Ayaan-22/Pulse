import {
  IsString,
  IsEnum,
  IsOptional,
  IsMongoId,
  MinLength,
  MaxLength,
} from 'class-validator';
import { ReportType } from '../schemas/report.schema';

export class CreateReportDto {
  @IsMongoId()
  reportedUser: string;

  @IsEnum(ReportType)
  type: ReportType;

  @IsString()
  @MinLength(10)
  @MaxLength(1000)
  reason: string;

  @IsOptional()
  @IsMongoId()
  messageId?: string;

  @IsOptional()
  @IsMongoId()
  conversationId?: string;
}
