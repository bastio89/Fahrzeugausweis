"use client";

import { Printer } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";

/** Opens the browser's print dialog; "Save as PDF" there gives the PDF dossier. */
export function PrintButton({ label, variant = "outline" }: { label: string; variant?: "primary" | "outline" }) {
  return (
    <button type="button" onClick={() => window.print()} className={buttonClasses(variant, "sm")} data-testid="dossier-print">
      <Printer className="h-4 w-4" aria-hidden="true" />
      {label}
    </button>
  );
}
