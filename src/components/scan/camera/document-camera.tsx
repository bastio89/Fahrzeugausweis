"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { CameraOff, Check, Lightbulb, Loader2, RotateCcw, ScanSearch, Smartphone, X, ZoomIn, ZoomOut, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DETECT_PIXELS, sideLengths, type Quad } from "@/lib/scan/frame/detect";
import { createGuide, MIN_SHARPNESS, sharpnessOf, type GuideState, type Hint } from "@/lib/scan/frame/guide";
import { cn } from "@/lib/utils";
import { createFinder } from "./finder";
import type { Pixels } from "./finder-tasks";
import { createOverlay, resultFrame, waitingFrame, type Size } from "./overlay";

type Subject = "registration" | "receipt";

/** Long side / short side to look for, and the shape (width / height) of the empty frame. */
const SHAPES: Record<Subject, { ratio?: number; frame: number }> = {
  // A6 page or the open A5 document: both have the proportions of a DIN sheet
  registration: { ratio: Math.SQRT2, frame: 1 / Math.SQRT2 },
  receipt: { frame: 0.55 },
};

const HINT_ICONS: Record<Hint, LucideIcon> = { search: ScanSearch, closer: ZoomIn, back: ZoomOut, flat: Smartphone, light: Lightbulb, hold: Check };

/** Pause between two searches */
const SEARCH_EVERY_MS = 90;
/** Side of the square that is checked for sharpness, in pixels of the finished picture */
const PATCH = 360;
/** The straightened document stays on screen this long before the camera closes */
const SHOW_MS = 260;

/** True if the page can show a live camera picture (secure context, browser support). */
export function hasLiveCamera(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.mediaDevices?.getUserMedia === "function";
}

type Rect = { x: number; y: number; width: number; height: number };

/** The part of the video that is on screen (`object-fit: cover` cuts the rest off). */
function visiblePart(video: HTMLVideoElement, view: Size): Rect {
  const scale = Math.max(view.width / video.videoWidth, view.height / video.videoHeight);
  const width = Math.min(video.videoWidth, view.width / scale);
  const height = Math.min(video.videoHeight, view.height / scale);
  return { x: (video.videoWidth - width) / 2, y: (video.videoHeight - height) / 2, width, height };
}

function grab(canvas: HTMLCanvasElement, source: CanvasImageSource, part: Rect, width: number, height: number): Pixels {
  canvas.width = width;
  canvas.height = height;
  // Not read often enough to justify a canvas in main memory: scaling a 4K picture there is slow
  const ctx = canvas.getContext("2d", { willReadFrequently: false });
  if (!ctx) throw new Error("no 2d context");
  ctx.drawImage(source, part.x, part.y, part.width, part.height, 0, 0, width, height);
  return ctx.getImageData(0, 0, width, height) as Pixels;
}

const scaleQuad = (q: Quad, sx: number, sy: number) => q.map((p) => ({ x: p.x * sx, y: p.y * sy })) as Quad;

type Phase = "starting" | "live" | "cropping" | "result" | "denied" | "unavailable";

type Props = {
  subject: Subject;
  /** Longest side of the photo in pixels */
  maxEdge: number;
  /** Ask before handing over the photo; without it the page behind shows the preview */
  review?: boolean;
  onCapture: (photo: File) => void;
  onClose: () => void;
  /** Take the photo with the phone's own camera app instead */
  onFallback: () => void;
};

/**
 * Full-screen camera that finds the document in the live picture: the frame
 * snaps onto it, says whether to move closer or away, takes the photo on its
 * own once everything fits and hands over only the straightened document,
 * without the background. All of it happens on the device.
 */
export function DocumentCamera({ subject, maxEdge, review = false, onCapture, onClose, onFallback }: Props) {
  const t = useTranslations("camera");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const resultRef = useRef<HTMLCanvasElement>(null);
  const shadeRef = useRef<SVGPathElement>(null);
  const outlineRef = useRef<SVGPathElement>(null);
  const cornersRef = useRef<SVGPathElement>(null);
  const ghostRef = useRef<SVGPathElement>(null);
  const ringRef = useRef<SVGCircleElement>(null);
  const controls = useRef<{ capture: () => void; retake: () => void } | null>(null);
  const photo = useRef<File | null>(null);
  const [phase, setPhase] = useState<Phase>("starting");
  const [hint, setHint] = useState<Hint>("search");
  const [found, setFound] = useState(false);
  const [cropped, setCropped] = useState(false);

  const latest = useRef({ onCapture });
  useEffect(() => {
    latest.current = { onCapture };
  });

  useEffect(() => {
    const dialog = dialogRef.current!;
    const video = videoRef.current!;
    const result = resultRef.current!;
    const { ratio, frame } = SHAPES[subject];
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finder = createFinder();
    const guide = createGuide();
    const overlay = createOverlay(
      { shade: shadeRef.current!, outline: outlineRef.current!, corners: cornersRef.current!, ghost: ghostRef.current! },
      reducedMotion,
    );
    const small = document.createElement("canvas");
    const patch = document.createElement("canvas");
    const idle: GuideState = { hint: "search", quad: null, progress: 0 };

    let closed = false;
    let stream: MediaStream | null = null;
    let now: Phase = "starting";
    let state = idle;
    let searching = false;
    let nextSearch = 0;
    /** Width and height the finished picture has on screen; null while there is none */
    let resultSize: Size | null = null;
    let raf = 0;

    const go = (next: Phase) => {
      now = next;
      setPhase(next);
    };
    const viewSize = (): Size => ({ width: dialog.clientWidth, height: dialog.clientHeight });

    function show(next: GuideState) {
      state = next;
      setHint(next.hint);
      setFound(next.quad !== null);
      ringRef.current?.style.setProperty("stroke-dashoffset", String(1 - next.progress));
    }

    /** Is the print in the middle of the document in focus? */
    function sharpEnough(quad: Quad, part: Rect): boolean {
      const inVideo = scaleQuad(quad, part.width, part.height);
      const long = Math.max(...sideLengths(inVideo));
      const side = PATCH * Math.max(1, long / maxEdge);
      const cx = part.x + inVideo.reduce((s, p) => s + p.x, 0) / 4;
      const cy = part.y + inVideo.reduce((s, p) => s + p.y, 0) / 4;
      return sharpnessOf(grab(patch, video, { x: cx - side / 2, y: cy - side / 2, width: side, height: side }, PATCH, PATCH)) >= MIN_SHARPNESS;
    }

    async function search(time: number) {
      searching = true;
      nextSearch = time + SEARCH_EVERY_MS;
      try {
        const part = visiblePart(video, viewSize());
        const k = Math.sqrt(DETECT_PIXELS / (part.width * part.height));
        const image = grab(small, video, part, Math.round(part.width * k), Math.round(part.height * k));
        const { width, height } = image;
        const seen = await finder.run({ type: "detect", image, ratio });
        if (closed || now !== "live") return;
        show(guide.update({ ...seen, width, height }, performance.now()));
        if (state.progress >= 1 && state.quad && sharpEnough(state.quad, part)) void capture();
      } catch (err) {
        if (!closed) console.warn("[camera] search failed", err);
      } finally {
        searching = false;
      }
    }

    async function capture() {
      if (now !== "live" || !video.videoWidth) return;
      go("cropping");
      const view = viewSize();
      const part = visiblePart(video, view);
      const full = document.createElement("canvas");
      full.width = Math.round(part.width);
      full.height = Math.round(part.height);
      const ctx = full.getContext("2d");
      if (!ctx) return go("unavailable");
      ctx.drawImage(video, part.x, part.y, part.width, part.height, 0, 0, full.width, full.height);
      video.pause();
      const whole: Rect = { x: 0, y: 0, width: full.width, height: full.height };

      // Search this very picture once more: the frame on screen is a moment old
      let quad = state.quad && scaleQuad(state.quad, full.width, full.height);
      let sheet: Pixels | null = null;
      try {
        const k = Math.sqrt(DETECT_PIXELS / (full.width * full.height));
        const image = grab(small, full, whole, Math.round(full.width * k), Math.round(full.height * k));
        const { width, height } = image;
        const { detection } = await finder.run({ type: "detect", image, ratio });
        if (detection) quad = scaleQuad(detection.quad, full.width / width, full.height / height);
        if (quad) {
          const reach = 2.5 / k;
          const x0 = Math.max(0, Math.floor(Math.min(...quad.map((p) => p.x)) - 2 * reach));
          const y0 = Math.max(0, Math.floor(Math.min(...quad.map((p) => p.y)) - 2 * reach));
          const x1 = Math.min(full.width, Math.ceil(Math.max(...quad.map((p) => p.x)) + 2 * reach));
          const y1 = Math.min(full.height, Math.ceil(Math.max(...quad.map((p) => p.y)) + 2 * reach));
          sheet = await finder.run({
            type: "crop",
            image: ctx.getImageData(x0, y0, x1 - x0, y1 - y0) as Pixels,
            quad: quad.map((p) => ({ x: p.x - x0, y: p.y - y0 })) as Quad,
            reach,
            maxEdge,
          });
        }
      } catch (err) {
        if (!closed) console.warn("[camera] crop failed", err);
      }
      if (closed) return;

      const paint = result.getContext("2d");
      if (!paint) return go("unavailable");
      if (sheet) {
        result.width = sheet.width;
        result.height = sheet.height;
        paint.putImageData(new ImageData(sheet.data, sheet.width, sheet.height), 0, 0);
      } else {
        // Nothing found: the picture as it was on screen
        const k = Math.min(1, maxEdge / Math.max(full.width, full.height));
        result.width = Math.round(full.width * k);
        result.height = Math.round(full.height * k);
        paint.drawImage(full, 0, 0, result.width, result.height);
      }
      full.width = full.height = 0; // Safari keeps canvas memory until it is told otherwise
      const blob = await new Promise<Blob | null>((resolve) => result.toBlob(resolve, "image/jpeg", 0.92));
      if (closed) return;
      if (!blob) return go("unavailable");
      photo.current = new File([blob], "scan.jpg", { type: "image/jpeg" });

      // The document lifts off the table and straightens up in the middle of the screen
      const { width, height } = resultFrame(view, result);
      resultSize = { width, height };
      result.style.width = `${width}px`;
      result.style.height = `${height}px`;
      if (sheet && quad) overlay.jump(scaleQuad(quad, view.width / whole.width, view.height / whole.height));
      else overlay.jump([{ x: 0, y: 0 }, { x: view.width, y: 0 }, { x: view.width, y: view.height }, { x: 0, y: view.height }]);
      setCropped(sheet !== null);
      go("result");
      if (!review) setTimeout(() => !closed && photo.current && latest.current.onCapture(photo.current), (reducedMotion ? 0 : 340) + SHOW_MS);
    }

    function retake() {
      photo.current = null;
      resultSize = null;
      guide.reset();
      show(idle);
      overlay.jump(waitingFrame(viewSize(), frame));
      go("live");
      video.play().catch(() => go("unavailable"));
    }

    function tick(time: number) {
      raf = requestAnimationFrame(tick);
      const view = viewSize();
      if (resultSize) {
        const { x, y, width, height } = resultFrame(view, resultSize);
        overlay.draw(time, view, [{ x, y }, { x: x + width, y }, { x: x + width, y: y + height }, { x, y: y + height }], "hold", false);
        overlay.place(result, resultSize);
        return;
      }
      if (now === "live" && !searching && time >= nextSearch && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) void search(time);
      // While the photo is being cut out, the frame stays where it was
      const target = state.quad ? scaleQuad(state.quad, view.width, view.height) : waitingFrame(view, frame);
      overlay.draw(time, view, target, state.hint, now === "live" && state.quad !== null);
    }

    async function start() {
      try {
        const opened = await navigator.mediaDevices.getUserMedia({
          audio: false,
          // As many pixels as the camera has: only the part with the document is kept
          video: { facingMode: { ideal: "environment" }, width: { ideal: 3840 }, height: { ideal: 2160 } },
        });
        if (closed) return opened.getTracks().forEach((track) => track.stop());
        stream = opened;
        opened.getVideoTracks()[0]?.addEventListener("ended", () => !closed && go("unavailable"));
        video.srcObject = opened;
        await video.play();
        if (!closed) go("live");
      } catch (err) {
        if (closed) return;
        console.warn("[camera] not available", err);
        go(err instanceof DOMException && err.name === "NotAllowedError" ? "denied" : "unavailable");
      }
    }

    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    dialog.showModal();
    controls.current = { capture: () => void capture(), retake };
    raf = requestAnimationFrame(tick);
    void start();

    return () => {
      closed = true;
      controls.current = null;
      cancelAnimationFrame(raf);
      finder.close();
      stream?.getTracks().forEach((track) => track.stop());
      video.srcObject = null;
      root.style.overflow = overflow;
      dialog.close();
    };
  }, [subject, maxEdge, review]);

  const failed = phase === "denied" || phase === "unavailable";
  const tone = !found || phase !== "live" ? "text-white" : hint === "hold" ? "text-brand-400" : "text-glow-400";
  const HintIcon = HINT_ICONS[hint];
  const hintText = hint === "search" ? t(`search.${subject}`) : t(hint);

  return (
    <dialog
      ref={dialogRef}
      aria-label={t(`title.${subject}`)}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none touch-none overflow-hidden bg-night-950 p-0 text-white select-none"
      data-testid="document-camera"
      data-phase={phase}
      data-hint={hint}
    >
      <video
        ref={videoRef}
        muted
        playsInline
        className={cn("absolute inset-0 h-full w-full object-cover transition-opacity duration-200", phase === "starting" || failed ? "opacity-0" : "opacity-100")}
      />
      <svg aria-hidden="true" className={cn("absolute inset-0 h-full w-full transition-[opacity,color] duration-200", tone, (phase === "starting" || failed) && "opacity-0")}>
        <path
          ref={shadeRef}
          fillRule="evenodd"
          className={cn(
            "fill-night-950 transition-[fill-opacity] duration-300 ease-[var(--ease-out-soft)]",
            phase === "result" || phase === "cropping" ? "[fill-opacity:0.94]" : found ? "[fill-opacity:0.55]" : "[fill-opacity:0.35]",
          )}
        />
        <path ref={ghostRef} fill="none" stroke="currentColor" strokeWidth="2.5" strokeDasharray="7 7" strokeLinejoin="round" opacity="0" />
        <path
          ref={outlineRef}
          stroke="currentColor"
          strokeWidth="1.5"
          strokeOpacity="0.7"
          strokeLinejoin="round"
          fill="currentColor"
          className={cn("transition-[fill-opacity,opacity] duration-200", found && phase === "live" ? "opacity-100" : "opacity-0", hint === "hold" ? "[fill-opacity:0.1]" : "[fill-opacity:0]")}
        />
        <path
          ref={cornersRef}
          fill="none"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={cn("transition-opacity duration-200", phase === "result" && "opacity-0")}
        />
      </svg>
      <canvas ref={resultRef} className={cn("absolute top-0 left-0 origin-top-left rounded-[2px]", phase !== "result" && "invisible")} data-testid="camera-result" />

      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-linear-to-b from-black/50 to-transparent" />
      <button
        type="button"
        onClick={onClose}
        aria-label={t("close")}
        className="pressable glass-dark absolute top-[calc(env(safe-area-inset-top)+0.75rem)] left-[calc(env(safe-area-inset-left)+0.75rem)] inline-flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>

      {failed ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 px-8 text-center" data-testid="camera-error">
          <CameraOff className="h-10 w-10 text-white/70" aria-hidden="true" />
          <p role="alert" className="max-w-xs text-[0.9375rem] leading-relaxed text-white/90">
            {t(phase)}
          </p>
          <Button variant="light" size="lg" onClick={onFallback}>
            {t("fallback")}
          </Button>
        </div>
      ) : (
        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-4 bg-linear-to-t from-black/60 to-transparent px-4 pt-12 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] short:inset-y-0 short:left-auto short:w-60 short:justify-center short:bg-linear-to-l short:py-4 short:pr-[calc(env(safe-area-inset-right)+1rem)]">
          <p role="status" className="glass-dark flex min-h-11 items-center rounded-full px-5 py-2 text-center text-[1.0625rem] leading-snug font-semibold" data-testid="camera-hint">
            {phase === "live" ? (
              <span key={hint} className="flex items-center gap-2 transition-[opacity,transform] duration-200 ease-[var(--ease-out-soft)] starting:opacity-0 motion-safe:starting:translate-y-1">
                <HintIcon className={cn("h-5 w-5 shrink-0", tone)} aria-hidden="true" />
                {hintText}
              </span>
            ) : phase === "result" ? (
              <span className="flex items-center gap-2">
                {cropped && <Check className="h-5 w-5 shrink-0 text-brand-400" aria-hidden="true" />}
                {t(cropped ? "cropped" : "whole")}
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                {t(phase === "starting" ? "starting" : "cropping")}
              </span>
            )}
          </p>
          {phase === "result" && review ? (
            <div className="flex h-19 w-full max-w-sm items-center gap-3 short:h-auto short:flex-col-reverse short:items-stretch">
              <Button variant="glass" size="lg" className="flex-1 px-4 short:flex-none" onClick={() => controls.current?.retake()}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                {t("retake")}
              </Button>
              <Button variant="light" size="lg" className="flex-1 px-4 short:flex-none" onClick={() => photo.current && onCapture(photo.current)} data-testid="camera-use">
                <Check className="h-5 w-5" aria-hidden="true" />
                {t("use")}
              </Button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => controls.current?.capture()}
              disabled={phase !== "live"}
              aria-label={t("shutter")}
              className="pressable relative h-19 w-19 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white disabled:opacity-60"
              data-testid="camera-shutter"
            >
              <svg viewBox="0 0 76 76" aria-hidden="true" className="absolute inset-0 -rotate-90">
                <circle cx="38" cy="38" r="35" fill="none" stroke="white" strokeOpacity="0.45" strokeWidth="4" />
                <circle
                  ref={ringRef}
                  cx="38"
                  cy="38"
                  r="35"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="5"
                  strokeLinecap="round"
                  pathLength="1"
                  strokeDasharray="1 1"
                  style={{ strokeDashoffset: 1 }}
                  className={cn("text-brand-400 transition-[stroke-dashoffset,opacity] duration-150 ease-linear", found && hint === "hold" ? "opacity-100" : "opacity-0")}
                />
              </svg>
              <span className="absolute inset-2 rounded-full bg-white" />
            </button>
          )}
        </div>
      )}
    </dialog>
  );
}
