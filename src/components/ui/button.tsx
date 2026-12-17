import * as React from "react";
import { cn } from "@/lib/utils";

type Size = "sm" | "md" | "lg" | "icon";

type Variant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "link" | "light" | "glass";

const variants: Record<Variant, string> = {
  primary:
    "bg-brand-700 text-white shadow-[0_1px_0_rgb(255_255_255/0.18)_inset,0_6px_16px_-6px_rgb(10_117_101/0.55)] hover:bg-brand-800",
  secondary: "bg-ink-100 text-ink-900 hover:bg-ink-200",
  outline: "border border-ink-200 bg-white text-ink-900 shadow-soft hover:border-ink-300 hover:bg-ink-50",
  ghost: "text-ink-700 hover:bg-ink-900/5",
  danger: "bg-red-600 text-white hover:bg-red-700",
  link: "text-brand-700 underline-offset-4 hover:underline px-0",
  light: "bg-white text-ink-950 shadow-lift hover:bg-ink-50",
  glass: "glass-dark text-white hover:bg-white/15",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-3.5 text-sm",
  md: "h-11 px-5 text-[0.9375rem]",
  lg: "h-13 px-7 text-base",
  icon: "h-11 w-11",
};

export function buttonClasses(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(
    "pressable inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold tracking-[-0.005em]",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500",
    "disabled:pointer-events-none disabled:opacity-50",
    variants[variant],
    sizes[size],
    className,
  );
}

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
};

export function Button({ variant, size, className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonClasses(variant, size, className)} {...props} />;
}
