interface BadgeProps {
  label: string;
  variant?: "blue" | "violet" | "green" | "orange" | "red" | "muted";
}

const styles: Record<string, string> = {
  blue:   "rgba(58,141,255,0.15)",
  violet: "rgba(139,92,246,0.15)",
  green:  "rgba(16,185,129,0.15)",
  orange: "rgba(245,158,11,0.15)",
  red:    "rgba(239,68,68,0.15)",
  muted:  "rgba(129,146,162,0.15)",
};
const textStyles: Record<string, string> = {
  blue:   "var(--color-blue)",
  violet: "var(--color-violet)",
  green:  "var(--color-green)",
  orange: "var(--color-orange)",
  red:    "var(--color-red)",
  muted:  "var(--color-muted)",
};

export default function Badge({ label, variant = "blue" }: BadgeProps) {
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold"
      style={{ background: styles[variant], color: textStyles[variant], border: `1px solid ${textStyles[variant]}40` }}>
      {label}
    </span>
  );
}
