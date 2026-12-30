import { LoaderCircle } from "lucide-react";
import type { ComponentProps } from "react";

const VARIANTS = {
  primary: "bg-emerald-500 text-emerald-950 hover:bg-emerald-400",
  secondary: "bg-raised text-zinc-100 hover:bg-zinc-700",
  ghost: "text-zinc-300 hover:bg-raised hover:text-white",
  danger: "bg-red-500/15 text-red-300 hover:bg-red-500/25",
};

const SIZES = {
  sm: "h-10 px-3 text-sm",
  md: "h-12 px-4 text-base",
  icon: "size-11",
};

type ButtonProps = ComponentProps<"button"> & {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
  loading?: boolean;
};

export function Button({ variant = "secondary", size = "md", loading, disabled, className = "", children, type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    >
      {loading && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
