/**
 * Records the pixel size of every image in public/images into src/content/media.json,
 * mirroring the width/height WordPress returns in media_details. Run after adding
 * or replacing local images: npm run media
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../public', import.meta.url));
const out = fileURLToPath(new URL('../src/content/media.json', import.meta.url));

function webpSize(buf: Buffer): { width: number; height: number } {
  const chunk = buf.toString('ascii', 12, 16);
  if (chunk === 'VP8X') return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
  if (chunk === 'VP8L') {
    const bits = buf.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (chunk === 'VP8 ')
    return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  throw new Error('Unsupported WebP chunk');
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const media: Record<string, { width: number; height: number }> = {};
for (const file of walk(join(root, 'images'))
  .filter((f) => f.endsWith('.webp'))
  .sort()) {
  media[`/${relative(root, file)}`] = webpSize(readFileSync(file));
}
writeFileSync(out, `${JSON.stringify(media, null, 2)}\n`);
console.log(`media.json: ${Object.keys(media).length} images`);
