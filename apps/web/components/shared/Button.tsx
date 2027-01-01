import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[#FA500F]/15 text-[#D93F04] dark:text-[#FF8552] border border-[#FA500F]/35 hover:bg-[#FA500F]/20 hover:border-[#FA500F]/55 hover:-translate-y-[1px] active:translate-y-0 active:scale-[0.97]",
  secondary:
    "bg-[var(--bg-surface)]/80 text-[var(--text-primary)] border border-[var(--border-color)] hover:border-[#FA500F]/40 hover:bg-[var(--bg-subtle)] hover:-translate-y-[1px] active:translate-y-0 active:scale-[0.97]",
  ghost:
    "bg-transparent text-[var(--text-secondary)] border border-transparent hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] active:scale-[0.97]",
  danger:
    "bg-[var(--bg-surface)]/80 text-[var(--status-error-text)] border border-[var(--border-color)] hover:bg-[var(--status-error-bg)] hover:border-[var(--status-error-border)] active:scale-[0.97]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-8 px-4 text-xs rounded-full gap-1.5",
  md: "h-10 px-5 text-sm rounded-full gap-2",
  lg: "h-12 px-7 text-sm rounded-full gap-2",
};

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`cursor-pointer inline-flex items-center justify-center font-semibold tracking-[-0.01em] backdrop-blur-sm transition-all duration-200 ease-out disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:active:scale-100 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
