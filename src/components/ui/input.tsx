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
        "flex h-10 w-full rounded-xl border border-[#2B3852] bg-[#0B1020]/80 px-3.5 py-2 text-sm text-[#F8FAFC] placeholder:text-[#A1AEC2]/60 shadow-[inset_0_1px_2px_rgba(4,7,17,0.35)] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]/35 focus-visible:border-[#8B5CF6] disabled:cursor-not-allowed disabled:bg-[#080D19] disabled:opacity-60",
        className
      )}
      {...props}
    />
  );
});
Input.displayName = "Input";

export { Input };
