/**
 * Generates PWA icons and the favicon from the neutral logo mark.
 * Run: npx tsx scripts/generate-icons.ts
 */
import sharp from "sharp";
import path from "node:path";

const color = "#0a7565";
const mark = (pad: number) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" fill="${color}"/>
  <g transform="translate(${pad} ${pad}) scale(${(32 - 2 * pad) / 32})">
    <rect x="2" y="6" width="28" height="20" rx="4" fill="#fff"/>
    <rect x="6" y="11" width="9" height="2.5" rx="1.25" fill="${color}"/>
    <rect x="6" y="16" width="13" height="2" rx="1" fill="${color}" opacity="0.75"/>
    <rect x="6" y="20" width="10" height="2" rx="1" fill="${color}" opacity="0.75"/>
    <circle cx="24" cy="17" r="3.5" fill="none" stroke="${color}" stroke-width="2"/>
  </g>
</svg>`;

async function main() {
  const out = path.join(process.cwd(), "public");
  await sharp(Buffer.from(mark(2))).resize(192, 192).png().toFile(path.join(out, "icon-192.png"));
  await sharp(Buffer.from(mark(2))).resize(512, 512).png().toFile(path.join(out, "icon-512.png"));
  await sharp(Buffer.from(mark(6))).resize(512, 512).png().toFile(path.join(out, "icon-maskable-512.png"));
  await sharp(Buffer.from(mark(2))).resize(180, 180).png().toFile(path.join(process.cwd(), "src/app/apple-icon.png"));
  await sharp(Buffer.from(mark(1))).resize(64, 64).png().toFile(path.join(process.cwd(), "src/app/icon.png"));
  console.log("Icons written.");
}

main();
