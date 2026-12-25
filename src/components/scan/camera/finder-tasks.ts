import { cropDocument, refineQuad } from "@/lib/scan/frame/crop";
import { detectDocument, type Detection, type Quad } from "@/lib/scan/frame/detect";
import { brightnessOf } from "@/lib/scan/frame/guide";

export type Pixels = { width: number; height: number; data: Uint8ClampedArray<ArrayBuffer> };

export type FinderTask =
  | { type: "detect"; image: Pixels; ratio?: number }
  /** `reach`: how far (in pixels) the real edges may be from the corners given */
  | { type: "crop"; image: Pixels; quad: Quad; reach: number; maxEdge: number };

/** What a search returns: the document, if there is one, and how bright it is */
export type Sighting = { detection: Detection | null; brightness: number };

export type FinderResult<T extends FinderTask> = T extends { type: "detect" } ? Sighting : Pixels | null;

/** The work itself; runs in the worker, or on the page where workers are not available. */
export function runFinderTask(task: FinderTask): Sighting | Pixels | null {
  if (task.type === "crop") return cropDocument(task.image, refineQuad(task.image, task.quad, task.reach), task.maxEdge);
  const detection = detectDocument(task.image, { ratio: task.ratio });
  return { detection, brightness: brightnessOf(task.image, detection?.quad ?? null) };
}
