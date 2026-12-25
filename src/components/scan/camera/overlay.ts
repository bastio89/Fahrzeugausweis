/**
 * Draws the moving frame on the camera picture: four corner brackets that wait
 * around an empty frame and snap onto the document once it is found. Everything
 * moves on critically damped springs, so a new target (every few frames) never
 * makes them jump or restart.
 *
 * Plain DOM instead of React state: it changes on every animation frame.
 */
import { fitHomography, type Pt } from "@/lib/scan/form/geometry";
import type { Hint } from "@/lib/scan/frame/guide";
import type { Quad } from "@/lib/scan/frame/detect";

export type Size = { width: number; height: number };

/** Time in seconds the brackets take to reach a new place */
const RESPONSE = 0.3;
/** One run of the "come closer" / "move away" ghost frame */
const GHOST_MS = 1500;
/** How much of the picture the document should fill; the ghost frame grows or shrinks to this size */
const GOOD_FILL = 0.88;

const path = (pts: readonly Pt[]) => `M${pts.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L")}Z`;
const mix = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** Phone held sideways: the controls sit on the right instead of below (same limit as the `short` variant in globals.css). */
const sideways = (view: Size) => view.width > view.height && view.height <= 520;

/** The waiting frame: centred between the bars, in the shape of the document. `ratio` is width / height. */
export function waitingFrame(view: Size, ratio: number): Quad {
  const side = sideways(view);
  const width = Math.min(view.width * 0.8, view.height * (side ? 0.84 : 0.58) * ratio);
  const height = width / ratio;
  const x = (view.width - width) / 2;
  const y = (view.height - height) * (side ? 0.5 : 0.44);
  return [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ];
}

/** Where the finished picture of this shape comes to rest: as large as fits next to the controls. */
export function resultFrame(view: Size, picture: Size): Size & Pt {
  const stage = sideways(view)
    ? { x: 72, y: 16, width: view.width - 72 - 240, height: view.height - 32 }
    : { x: view.width * 0.06, y: 80, width: view.width * 0.88, height: view.height - 250 };
  const k = Math.min(stage.width / picture.width, stage.height / picture.height);
  const width = picture.width * k;
  const height = picture.height * k;
  return { x: stage.x + (stage.width - width) / 2, y: stage.y + (stage.height - height) / 2, width, height };
}

/** Same shape, moved to the centre and scaled to the size it should have. */
function wellPlaced(quad: Quad, view: Size): Quad {
  const xs = quad.map((p) => p.x);
  const ys = quad.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = GOOD_FILL / Math.max((x1 - x0) / view.width, (y1 - y0) / view.height);
  // A document that runs over the edge already looks "full": shrink the ghost visibly
  const scale = k < 1 ? Math.min(k, 0.8) : k;
  return quad.map((p) => ({ x: view.width / 2 + (p.x - (x0 + x1) / 2) * scale, y: view.height / 2 + (p.y - (y0 + y1) / 2) * scale })) as Quad;
}

/** L-shaped brackets on the four corners, following the sides of the document. */
function brackets(q: readonly Pt[]): string {
  return q
    .map((p, i) => {
      const before = mix(p, q[(i + 3) % 4], 0.16);
      const after = mix(p, q[(i + 1) % 4], 0.16);
      return `M${before.x.toFixed(1)} ${before.y.toFixed(1)}L${p.x.toFixed(1)} ${p.y.toFixed(1)}L${after.x.toFixed(1)} ${after.y.toFixed(1)}`;
    })
    .join("");
}

/** CSS matrix that lays a `size` element (origin top left) onto the four corners. */
function matrixFor(size: Size, corners: readonly Pt[]): string {
  const m = fitHomography(
    [
      { x: 0, y: 0 },
      { x: size.width, y: 0 },
      { x: size.width, y: size.height },
      { x: 0, y: size.height },
    ],
    [...corners],
  );
  if (!m) return "none";
  return `matrix3d(${[m[0], m[3], 0, m[6], m[1], m[4], 0, m[7], 0, 0, 1, 0, m[2], m[5], 0, m[8]].map((v) => +v.toFixed(8)).join(",")})`;
}

export type OverlayParts = {
  shade: SVGPathElement;
  outline: SVGPathElement;
  corners: SVGPathElement;
  ghost: SVGPathElement;
};

export function createOverlay(parts: OverlayParts, reducedMotion: boolean) {
  let pos: Pt[] | null = null;
  let speed: Pt[] = [];
  let last = 0;
  let ghostStart = 0;
  let ghostHint: Hint | null = null;

  return {
    /** Puts the brackets somewhere without moving there. */
    jump(corners: Quad) {
      pos = corners.map((p) => ({ ...p }));
      speed = corners.map(() => ({ x: 0, y: 0 }));
    },
    /** One animation frame. `target` in view pixels; `found` is false while the frame is only waiting. */
    draw(now: number, view: Size, target: Quad, hint: Hint, found: boolean) {
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      if (!pos || reducedMotion) {
        pos = target.map((p) => ({ ...p }));
        speed = target.map(() => ({ x: 0, y: 0 }));
      } else {
        // Exact step of a critically damped spring: no overshoot, stable at any frame rate
        const w = (2 * Math.PI) / RESPONSE;
        const decay = Math.exp(-w * dt);
        pos.forEach((p, i) => {
          for (const axis of ["x", "y"] as const) {
            const off = p[axis] - target[i][axis];
            const push = (speed[i][axis] + w * off) * dt;
            speed[i][axis] = (speed[i][axis] - w * push) * decay;
            p[axis] = target[i][axis] + (off + push) * decay;
          }
        });
      }
      const shape = path(pos);
      parts.shade.setAttribute("d", `M0 0H${view.width}V${view.height}H0Z${shape}`);
      parts.outline.setAttribute("d", shape);
      parts.corners.setAttribute("d", brackets(pos));

      const guides = found && (hint === "closer" || hint === "back");
      if (!guides || reducedMotion) {
        ghostHint = null;
        parts.ghost.style.opacity = "0";
      } else {
        if (ghostHint !== hint) {
          ghostHint = hint;
          ghostStart = now;
        }
        const t = ((now - ghostStart) % GHOST_MS) / GHOST_MS;
        const goal = wellPlaced(target, view);
        const eased = 1 - (1 - Math.min(1, t / 0.75)) ** 3;
        parts.ghost.setAttribute("d", path(pos.map((p, i) => mix(p, goal[i], eased))));
        parts.ghost.style.opacity = String(Math.min(1, t / 0.12) * Math.min(1, (1 - t) / 0.35) * 0.9);
      }
    },
    /** Lays the straightened document onto the moving corners. */
    place(el: HTMLElement, size: Size) {
      if (pos) el.style.transform = matrixFor(size, pos);
    },
    /** Greatest distance to the target in pixels. */
    distance: (target: Quad) => (pos ? Math.max(...pos.map((p, i) => Math.hypot(p.x - target[i].x, p.y - target[i].y))) : 0),
  };
}
