// Encodes the AVIF renditions for build_photos.py: reads a JSON list of [inputPng, outputAvif] pairs.
import { readFileSync } from 'node:fs';
import sharp from 'sharp';

const jobs = JSON.parse(readFileSync(process.argv[2], 'utf8'));
for (const [src, dst] of jobs) {
  await sharp(src).avif({ quality: 52, effort: 5 }).toFile(dst);
}
console.log(`${jobs.length} AVIF files`);
