// Lagar appikona (PNG) i public/ frå pikselfiguren til hunden.
// Bruk: npm run lag-appikon (køyr npm run lag-figurar først om hunden er endra)
//
// Ikonet er 80 × 80 pikslar: hunden (64 × 64) på eit kjøkkengolv med sjakkmønster.
// Bakgrunnen fyller heile flata, så det same ikonet fungerer som «maskable».

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { deflateSync } from 'node:zlib';

const N = 80;
const MARG = 8;

type Farge = [number, number, number];
const hex = (h: string): Farge => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Farge;

// Golvet: store fliser (10 × 10 pikslar) i to fargar, med fuge
const LYS = hex('#efe4cf');
const MORK = hex('#d9c7a6');
const FUGE = hex('#c9b796');
const pikslar: Farge[] = [];
for (let y = 0; y < N; y++) {
  for (let x = 0; x < N; x++) {
    const fuge = x % 10 === 0 || y % 10 === 0;
    pikslar.push(fuge ? FUGE : (Math.floor(x / 10) + Math.floor(y / 10)) % 2 ? MORK : LYS);
  }
}

// Hunden: les rektangla i SVG-fila, men hopp over lag som er skjulte (opacity="0")
const hund = readFileSync(resolve(process.cwd(), 'src/assets/hund.svg'), 'utf8');
for (const gruppe of hund.matchAll(/<g class="[^"]*"( opacity="0")?>([\s\S]*?)<\/g>/g)) {
  if (gruppe[1]) continue;
  for (const r of gruppe[2]!.matchAll(/<rect x="(\d+)" y="(\d+)" width="(\d+)" height="1" fill="(#[0-9a-f]{6})"\/>/g)) {
    const [x, y, b] = [Number(r[1]), Number(r[2]), Number(r[3])];
    for (let i = 0; i < b; i++) pikslar[(y + MARG) * N + x + i + MARG] = hex(r[4]!);
  }
}

// --- PNG ----------------------------------------------------------------------

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function bit(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

/** Skalerer ikonet til `storleik` med næraste nabo, så pikslane held seg skarpe. */
function png(storleik: number): Buffer {
  const rader: Buffer[] = [];
  for (let y = 0; y < storleik; y++) {
    const rad = Buffer.alloc(1 + storleik * 3);
    const sy = Math.floor((y * N) / storleik);
    for (let x = 0; x < storleik; x++) {
      const [r, g, b] = pikslar[sy * N + Math.floor((x * N) / storleik)]!;
      rad.set([r, g, b], 1 + x * 3);
    }
    rader.push(rad);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(storleik, 0);
  ihdr.writeUInt32BE(storleik, 4);
  ihdr.set([8, 2, 0, 0, 0], 8); // 8 bit, RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bit('IHDR', ihdr),
    bit('IDAT', deflateSync(Buffer.concat(rader), { level: 9 })),
    bit('IEND', Buffer.alloc(0)),
  ]);
}

const mappe = resolve(process.cwd(), 'public');
const filer: [string, Buffer | string][] = [
  ['ikon-192.png', png(192)],
  ['ikon-512.png', png(512)],
  ['apple-touch-icon.png', png(180)],
];
for (const [namn, innhald] of filer) {
  writeFileSync(resolve(mappe, namn), innhald);
  console.log(`Skreiv public/${namn} (${Math.round(innhald.length / 1024)} kB)`);
}
