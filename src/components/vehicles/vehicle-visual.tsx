import Image from "next/image";
import { cn } from "@/lib/utils";

const RENDERS = new Set(["pw", "motorrad", "wohnmobil", "lieferwagen", "anhaenger"]);

/** The user's own photo if there is one, otherwise a neutral studio render of the vehicle type. */
export function VehicleVisual({
  photoKey,
  type,
  className,
  sizes = "(min-width: 1024px) 30vw, 90vw",
  priority = false,
}: {
  photoKey?: string | null;
  type: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden bg-[radial-gradient(90%_75%_at_50%_78%,#e3f3ee_0%,#f4f6f8_58%,#eceff3_100%)]",
        className,
      )}
    >
      {photoKey ? (
        // User photos come from our own file route (signed, private); next/image is not used for them.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/api/files/${photoKey}`} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <>
          <span aria-hidden="true" className="absolute inset-x-[18%] bottom-[14%] h-[9%] rounded-[50%] bg-ink-900/20 blur-md" />
          <Image
            src={`/media/vehicle-${RENDERS.has(type) ? type : "pw"}.webp`}
            alt=""
            fill
            sizes={sizes}
            loading={priority ? "eager" : "lazy"}
            className="object-contain px-[9%] pt-[8%] pb-[12%]"
          />
        </>
      )}
    </div>
  );
}
