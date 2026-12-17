import { BadRequestException, Controller, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { randomBytes } from 'crypto';
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';

export const UPLOAD_DIR = process.env.UPLOAD_DIR ?? join(process.cwd(), 'uploads');
const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

type UploadedImage = { mimetype: string; size: number; buffer: Buffer };

/** Image upload for logos, store covers and item photos. Files are served at /uploads/<name>. */
@Controller('uploads')
export class UploadsController {
  @Post()
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  upload(@UploadedFile() file?: UploadedImage) {
    if (!file) throw new BadRequestException('Send an image in the "file" field');
    const ext = TYPES[file.mimetype];
    if (!ext) throw new BadRequestException('Only JPG, PNG or WebP images');
    mkdirSync(UPLOAD_DIR, { recursive: true });
    const name = `${Date.now().toString(36)}-${randomBytes(6).toString('hex')}.${ext}`;
    writeFileSync(join(UPLOAD_DIR, name), file.buffer);
    const base = process.env.PUBLIC_API_URL ?? '';
    return { url: `${base}/uploads/${name}`, path: `/uploads/${name}` };
  }
}
