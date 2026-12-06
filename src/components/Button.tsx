import React from "react";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  children: React.ReactNode;
}

export default function Button({ variant = "primary", size = "md", loading, children, className = "", disabled, ...rest }: ButtonProps) {
  const base = "inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none";

  const variants: Record<string, string> = {
    primary:   "text-white focus:ring-blue-500",
    secondary: "focus:ring-slate-500",
    danger:    "focus:ring-red-500",
    ghost:     "focus:ring-slate-500",
  };

  const inlineStyles: Record<string, React.CSSProperties> = {
    primary:   { background: "linear-gradient(135deg, var(--color-blue), var(--color-blue-dark))", color: "white" },
    secondary: { background: "var(--color-card)", border: "1px solid var(--color-border)", color: "var(--color-text)" },
    danger:    { background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.3)", color: "var(--color-red)" },
    ghost:     { background: "transparent", color: "var(--color-muted)" },
  };

  const sizes: Record<string, string> = {
    sm: "px-3 py-1.5 text-xs",
    md: "px-4 py-2 text-sm",
    lg: "px-6 py-3 text-base",
  };

  return (
    <button className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      style={inlineStyles[variant]}
      disabled={disabled || loading}
      {...rest}>
      {loading ? (
        <span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
      ) : children}
    </button>
  );
}
