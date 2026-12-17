import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '@nestjs/passport';
import { memoryStorage } from 'multer';
import type { Response } from 'express';
import { UploadService } from './upload.service';

@Controller('uploads')
@UseGuards(AuthGuard('jwt'))
export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 50 * 1024 * 1024, files: 1, fields: 0 },
    }),
  )
  async uploadFile(
    @UploadedFile() file: Express.Multer.File,
    @Req() req: { user: { userId: string } },
    @Query('encrypt') encrypt?: string,
    @Query('avatar') avatar?: string,
  ) {
    if (!file?.size) throw new BadRequestException('Choose a non-empty file');
    return this.uploadService.saveEncryptedFile(
      file,
      req.user.userId,
      encrypt !== 'false',
      avatar === 'true',
    );
  }

  @Get(':filename')
  async seeUploadedFile(
    @Param('filename') filename: string,
    @Req() req: { user: { userId: string } },
    @Res() res: Response,
  ) {
    const data = await this.uploadService.getDecryptedFile(
      filename,
      req.user.userId,
    );
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Type', data.mimetype);
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.attachment(data.originalName);
    res.type(data.mimetype).send(data.buffer);
  }

  @Delete(':filename')
  async deleteFile(
    @Param('filename') filename: string,
    @Req() req: { user: { userId: string } },
  ) {
    await this.uploadService.deleteFile(filename, req.user.userId);
    return { message: 'File deleted successfully' };
  }

  @Get(':filename/metadata')
  async getFileMetadata(
    @Param('filename') filename: string,
    @Req() req: { user: { userId: string } },
  ) {
    const metadata = await this.uploadService.getFileMetadata(
      filename,
      req.user.userId,
    );
    return {
      filename: metadata.filename,
      originalName: metadata.originalName,
      mimetype: metadata.mimetype,
      size: metadata.size,
      isEncrypted: metadata.isEncrypted,
    };
  }
}
