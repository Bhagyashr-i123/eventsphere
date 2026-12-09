import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "secondary" | "outline" | "ghost" | "destructive";
  size?: "default" | "sm" | "lg" | "icon";
}

const variantClasses: Record<NonNullable<ButtonProps["variant"]>, string> = {
  default:
    "bg-gradient-to-r from-[#8B5CF6] to-[#6366F1] text-white shadow-[0_4px_16px_rgba(139,92,246,0.32)] hover:from-[#9D74FF] hover:to-[#7477F8] hover:shadow-[0_6px_22px_rgba(139,92,246,0.48)]",
  secondary:
    "bg-[#1C2740] text-[#F8FAFC] border border-[#2B3852] hover:bg-[#233150] hover:border-[#3D5075]",
  outline:
    "border border-[#2B3852] bg-[#151D31] text-[#F8FAFC] shadow-[0_2px_8px_rgba(4,7,17,0.3)] hover:bg-[#1C2740] hover:border-[#41547A]",
  ghost:
    "bg-transparent text-[#A1AEC2] hover:bg-[#1C2740] hover:text-[#F8FAFC]",
  destructive:
    "bg-[#FB7185]/14 text-[#FDA4AF] border border-[#FB7185]/35 hover:bg-[#FB7185]/22 hover:border-[#FB7185]/55",
};

const sizeClasses: Record<NonNullable<ButtonProps["size"]>, string> = {
  default: "h-10 px-4 py-2 text-sm",
  sm: "h-8.5 px-3 text-xs",
  lg: "h-11 px-5 text-sm",
  icon: "h-9 w-9",
};

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-medium transition-all duration-150 active:scale-[0.975] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B1020] disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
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
