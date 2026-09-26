import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
if (!process.argv[2]) throw new Error('Pass the path to your landscape image.');
await mkdir('apps/web/public/images', { recursive: true });
await sharp(process.argv[2])
  .resize({ width: 1600, withoutEnlargement: true })
  .webp({ quality: 84, effort: 6 })
  .toFile('apps/web/public/images/open-sky.webp');
