import React from "react";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  children: React.ReactNode;
}

export default function Button({
  variant = "primary",
  size = "md",
  loading,
  children,
  className = "",
  disabled,
  ...rest
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center gap-2 font-medium rounded-xl transition-all duration-150 active:scale-[0.975] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6] focus:ring-offset-2 focus:ring-offset-[#0B1020] disabled:opacity-50 disabled:pointer-events-none cursor-pointer";

  const variants: Record<string, string> = {
    primary:
      "bg-gradient-to-r from-[#8B5CF6] to-[#6366F1] text-white shadow-[0_4px_16px_rgba(139,92,246,0.3)] hover:from-[#9D74FF] hover:to-[#7477F8] hover:shadow-[0_6px_22px_rgba(139,92,246,0.45)]",
    secondary:
      "bg-[#1C2740] border border-[#2B3852] text-[#F8FAFC] hover:bg-[#233150] hover:border-[#3D5075]",
    danger:
      "bg-[#FB7185]/14 border border-[#FB7185]/35 text-[#FDA4AF] hover:bg-[#FB7185]/22 hover:border-[#FB7185]/55",
    ghost:
      "bg-transparent text-[#A1AEC2] hover:bg-[#1C2740] hover:text-[#F8FAFC]",
  };

  const sizes: Record<string, string> = {
    sm: "px-3 py-1.5 text-xs",
    md: "px-4 py-2 text-sm",
    lg: "px-6 py-3 text-base",
  };

  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? (
        <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current/30 border-t-current" />
      ) : (
        children
      )}
    </button>
  );
}
