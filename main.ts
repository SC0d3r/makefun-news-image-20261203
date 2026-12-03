import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const MAX_BYTES = 1048576, MAX_DIM = 1024;
const src = join(import.meta.dirname, 'entry.png');
const die = (msg: string): never => { console.error(`refusing: ${msg}`); process.exit(1); };

if (!existsSync(src)) die('entry.png is missing beside main.ts and is required as the source image');
const data = readFileSync(src);

function inspect(b: Buffer): { kind: string; w: number; h: number } | null {
  if (b.length >= 24 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    if (b.subarray(12, 16).toString('latin1') !== 'IHDR' || b.subarray(b.length - 8, b.length - 4).toString('latin1') !== 'IEND') return null;
    return { kind: 'PNG', w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  }
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8 && b[b.length - 2] === 0xff && b[b.length - 1] === 0xd9) {
    for (let i = 2; i + 9 < b.length;) {
      if (b[i] !== 0xff) return null;
      const m = b[i + 1], len = b.readUInt16BE(i + 2);
      if (m === 0xda || m === 0xd9 || len < 2 || i + 2 + len > b.length) break;
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { kind: 'JPEG', w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
      i += 2 + len;
    }
  }
  return null;
}

const info = inspect(data);
if (!info) die('entry.png is not a whole PNG or JPEG');
if (data.length > MAX_BYTES) die(`entry.png is ${data.length} bytes (max ${MAX_BYTES})`);
if (info.w > MAX_DIM || info.h > MAX_DIM) die(`entry.png is ${info.w}x${info.h} (max ${MAX_DIM}x${MAX_DIM})`);

const dir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
mkdirSync(dir, { recursive: true });
const dest = join(dir, 'entry.png');
writeFileSync(dest, data);
const copy = readFileSync(dest);
if (copy.length === 0) die('copied output file is empty');
if (!copy.equals(data)) die('copied output file is not byte-identical to entry.png');
console.log(`wrote ${dest} (${copy.length} bytes)`);
