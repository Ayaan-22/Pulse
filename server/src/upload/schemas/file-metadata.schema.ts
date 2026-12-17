import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type FileMetadataDocument = HydratedDocument<FileMetadata>;

@Schema({ timestamps: true })
export class FileMetadata {
  @Prop({ required: true, unique: true })
  filename: string;

  @Prop({ required: true })
  originalName: string;

  @Prop({ required: true })
  mimetype: string;

  @Prop({ required: true })
  size: number;

  @Prop({ default: false })
  isEncrypted: boolean;

  @Prop()
  encryptionKeyId?: string;

  @Prop()
  encryptionIv?: string;

  @Prop()
  encryptionTag?: string;

  @Prop()
  encryptionAlgorithm?: string;

  @Prop()
  uploadedBy: string; // User ID
}

export const FileMetadataSchema = SchemaFactory.createForClass(FileMetadata);

// Index for faster lookups
FileMetadataSchema.index({ uploadedBy: 1 });
