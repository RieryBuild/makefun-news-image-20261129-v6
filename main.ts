// main.ts — news-image-20261129 v6 entry program (Node 22, stdlib only).
// Copies the frozen entry.png (a 1024x1024 front page summing up the
// world's news of Sunday 29 November 2026) to $MAKEFUN_OUTPUT_DIR/entry.png
// after verifying: PNG magic, size <= 1 MiB, exact expected size,
// 1024x1024 dimensions, IEND chunk, and SHA-256 match. Deterministic:
// two runs write the same bytes.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const EXPECTED_SIZE = 523971;
const EXPECTED_SHA256 =
  "a50c3eb21960da66f4ce782470eade8415d50f2a4fd49b83972f59b2669542be";
const EXPECTED_WIDTH = 1024;
const EXPECTED_HEIGHT = 1024;

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, "entry.png");
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const dst = join(outDir, "entry.png");

const data = readFileSync(src);

// PNG magic: 89 50 4E 47 0D 0A 1A 0A
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
if (!data.subarray(0, 8).equals(PNG_MAGIC)) {
  throw new Error("entry.png is not a PNG (bad magic)");
}
if (data.length > 1048576) {
  throw new Error(`entry.png exceeds 1 MiB: ${data.length} bytes`);
}
if (data.length !== EXPECTED_SIZE) {
  throw new Error(`size mismatch: ${data.length} != ${EXPECTED_SIZE}`);
}
// IHDR width/height are big-endian uint32 at bytes 16-20 and 20-24.
const width = data.readUInt32BE(16);
const height = data.readUInt32BE(20);
if (width !== EXPECTED_WIDTH || height !== EXPECTED_HEIGHT) {
  throw new Error(`dimensions ${width}x${height} != 1024x1024`);
}
// IEND chunk: the last 12 bytes are 00 00 00 00 49 45 4E 44 AE 42 60 82.
const IEND = Buffer.from([
  0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
]);
if (!data.subarray(data.length - 12).equals(IEND)) {
  throw new Error("entry.png is missing its IEND chunk");
}
const sha = createHash("sha256").update(data).digest("hex");
if (sha !== EXPECTED_SHA256) {
  throw new Error(`sha256 mismatch: ${sha}`);
}

mkdirSync(outDir, { recursive: true });
writeFileSync(dst, data);
// Post-write verification: re-read the output and confirm the write
// landed intact (same size + same SHA-256). Fail loudly if it did not.
const written = readFileSync(dst);
if (written.length !== data.length) {
  throw new Error(`write incomplete: ${written.length} != ${data.length}`);
}
const writtenSha = createHash("sha256").update(written).digest("hex");
if (writtenSha !== sha) {
  throw new Error(`written sha256 mismatch: ${writtenSha}`);
}
console.log(`wrote ${dst} (${data.length} bytes, sha256 ${sha})`);
