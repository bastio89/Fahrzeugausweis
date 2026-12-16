"use client";

import type { ButtonHTMLAttributes } from "react";

/** Submit button that asks for confirmation before the form is sent. */
export function ConfirmButton({ message, onClick, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { message: string }) {
  return (
    <button
      type="submit"
      {...props}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
        onClick?.(e);
      }}
    />
  );
}
