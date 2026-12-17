import Image from "next/image";

/** Friendly empty state with the scan illustration. */
export function EmptyState({ title, text, children, testId }: { title: string; text?: string; children?: React.ReactNode; testId?: string }) {
  return (
    <div
      className="relative overflow-hidden rounded-[2rem] border border-ink-200/60 bg-[radial-gradient(70%_60%_at_50%_0%,#e3f6f0,#ffffff_70%)] px-6 py-12 text-center shadow-soft sm:py-16"
      data-testid={testId}
    >
      <div className="relative mx-auto h-28 w-56">
        <Image src="/media/vehicle-pw.webp" alt="" width={224} height={105} className="absolute bottom-0 left-0 w-44 object-contain opacity-90" />
        <Image src="/media/icon-scan.webp" alt="" width={96} height={96} className="absolute right-0 bottom-2 h-24 w-24 object-contain drop-shadow-xl" />
      </div>
      <p className="mt-6 text-xl font-semibold tracking-[-0.02em] text-ink-950">{title}</p>
      {text && <p className="mx-auto mt-2 max-w-md text-[0.9375rem] leading-relaxed text-ink-600">{text}</p>}
      {children && <div className="mt-7 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}
