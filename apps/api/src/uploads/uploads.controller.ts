import { BadRequestException, Controller, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { randomBytes } from 'crypto';
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';

export const UPLOAD_DIR = process.env.UPLOAD_DIR ?? join(process.cwd(), 'uploads');
const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

type UploadedImage = { mimetype: string; size: number; buffer: Buffer };

/** The browser's declared type is not trusted: the first bytes must match it. */
function looksLike(ext: string, b: Buffer) {
  if (ext === 'jpg') return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (ext === 'png') return b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (ext === 'webp') return b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP';
  return false;
}

/** Image upload for logos, store covers and item photos. Files are served at /uploads/<name>. */
@Controller('uploads')
export class UploadsController {
  @Post()
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  upload(@UploadedFile() file?: UploadedImage) {
    if (!file) throw new BadRequestException('Send an image in the "file" field');
    const ext = TYPES[file.mimetype];
    if (!ext || !looksLike(ext, file.buffer)) throw new BadRequestException('Only JPG, PNG or WebP images');
    mkdirSync(UPLOAD_DIR, { recursive: true });
    const name = `${Date.now().toString(36)}-${randomBytes(16).toString('hex')}.${ext}`;
    writeFileSync(join(UPLOAD_DIR, name), file.buffer);
    const base = process.env.PUBLIC_API_URL ?? '';
    return { url: `${base}/uploads/${name}`, path: `/uploads/${name}` };
  }
}
