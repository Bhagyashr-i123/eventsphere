import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "secondary" | "outline" | "ghost" | "destructive";
  size?: "default" | "sm" | "lg" | "icon";
}

const variantClasses: Record<NonNullable<ButtonProps["variant"]>, string> = {
  default:
    "bg-gradient-to-r from-[#3A8DFF] to-[#8B5CF6] text-white shadow-lg shadow-[#3A8DFF]/20 hover:opacity-95",
  secondary:
    "bg-[#1E293B] text-[#F0F4FF] border border-[#1E2D4D] hover:bg-[#26354D]",
  outline:
    "border border-[#1E2D4D] bg-transparent text-[#F0F4FF] hover:bg-[#1E2D4D]/40",
  ghost: "bg-transparent text-[#8192A2] hover:bg-white/5 hover:text-[#F0F4FF]",
  destructive:
    "bg-red-500/15 text-red-400 border border-red-500/30 hover:bg-red-500/25",
};

const sizeClasses: Record<NonNullable<ButtonProps["size"]>, string> = {
  default: "h-11 px-4 py-2 text-sm",
  sm: "h-9 px-3 text-xs",
  lg: "h-12 px-6 text-base",
  icon: "h-10 w-10",
};

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3A8DFF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B1020] disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button };
