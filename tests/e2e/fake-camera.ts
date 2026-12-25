/**
 * Fake camera for Chromium: plays a video file instead of a real camera. The
 * file is a row of JPEG pictures (MJPEG), so a scene like "too far away, then
 * close enough" can be put together from still pictures.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

export const CAMERA = { width: 1080, height: 1920 };

/** Launch options for `test.use`; the file only has to exist once the page opens the camera. */
export const fakeCamera = (file: string) => ({
  args: ["--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${file}`],
});

/** A wooden table with a document on it. `fill`: share of the picture width; without a document: just the table. */
export async function scene(document?: { image: Buffer; fill: number; angle?: number }): Promise<Buffer> {
  const { width, height } = CAMERA;
  const table = await sharp(path.join(process.cwd(), "public/media/desk.webp")).resize({ height: height * 1.4 }).toBuffer();
  let picture = sharp(await sharp(table).extract({ left: 1300, top: 300, width, height }).removeAlpha().toBuffer());
  if (document) {
    const turned = await sharp(document.image)
      .resize({ width: Math.round(width * document.fill) })
      .ensureAlpha()
      .rotate(document.angle ?? 3, { background: "#0000" })
      .png()
      .toBuffer();
    picture = picture.composite([{ input: turned, gravity: "centre" }]);
  }
  return picture.jpeg({ quality: 90, chromaSubsampling: "4:2:0" }).toBuffer();
}

/** Writes the scenes one after the other, 30 pictures per second; Chromium repeats the file from the start. */
export function writeVideo(file: string, scenes: { picture: Buffer; seconds: number }[]) {
  fs.writeFileSync(file, Buffer.concat(scenes.flatMap(({ picture, seconds }) => new Array<Buffer>(Math.round(seconds * 30)).fill(picture))));
}
