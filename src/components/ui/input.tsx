import * as React from "react";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => {
  return (
    <input
      type={type}
      ref={ref}
      className={cn(
        "flex h-11 w-full rounded-xl border border-[#1E2D4D] bg-[#0B1020]/70 px-3.5 py-2 text-sm text-[#F0F4FF] placeholder:text-[#8192A2]/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3A8DFF] focus-visible:border-[#3A8DFF] disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
});
Input.displayName = "Input";

export { Input };
