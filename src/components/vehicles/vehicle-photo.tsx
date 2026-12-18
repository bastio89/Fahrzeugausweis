import { cn } from "@/lib/utils";

/** The user's own vehicle photo. Without one we show no picture at all: a stock render says nothing about this car. */
export function VehiclePhoto({ photoKey, className }: { photoKey: string; className?: string }) {
  return (
    <div className={cn("relative overflow-hidden bg-ink-100", className)}>
      {/* User photos come from our own file route (signed, private); next/image is not used for them. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/api/files/${photoKey}`} alt="" className="absolute inset-0 h-full w-full object-cover" />
    </div>
  );
}
