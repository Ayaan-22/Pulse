import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

export type ReportDocument = HydratedDocument<Report>;

export enum ReportStatus {
  PENDING = 'pending',
  REVIEWING = 'reviewing',
  RESOLVED = 'resolved',
  DISMISSED = 'dismissed',
}

export enum ReportType {
  SPAM = 'spam',
  HARASSMENT = 'harassment',
  INAPPROPRIATE_CONTENT = 'inappropriate_content',
  FAKE_ACCOUNT = 'fake_account',
  IMPERSONATION = 'impersonation',
  OTHER = 'other',
}

@Schema({ timestamps: true })
export class Report {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  reportedBy: Types.ObjectId; // User who made the report

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  reportedUser: Types.ObjectId; // User being reported

  @Prop({
    type: String,
    enum: Object.values(ReportType),
    required: true,
  })
  type: ReportType;

  @Prop({ required: true })
  reason: string; // Detailed reason for the report

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Message' })
  messageId?: Types.ObjectId; // Optional: related message

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Conversation' })
  conversationId?: Types.ObjectId; // Optional: related conversation

  @Prop({
    type: String,
    enum: Object.values(ReportStatus),
    default: ReportStatus.PENDING,
  })
  status: ReportStatus;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User' })
  reviewedBy?: Types.ObjectId; // Admin who reviewed

  @Prop()
  reviewNotes?: string; // Admin's notes

  @Prop()
  resolvedAt?: Date;

  @Prop({ default: 0 })
  severity: number; // 0-10 severity score
}

export const ReportSchema = SchemaFactory.createForClass(Report);

// Indexes for faster queries
ReportSchema.index({ reportedUser: 1, status: 1 });
ReportSchema.index({ reportedBy: 1 });
ReportSchema.index({ status: 1 });
ReportSchema.index({ createdAt: -1 });
