interface BadgeProps {
  label: string;
  variant?: "blue" | "violet" | "cyan" | "green" | "orange" | "red" | "muted" | "coral";
}

const variantClasses: Record<NonNullable<BadgeProps["variant"]>, string> = {
  blue: "bg-[#22D3EE]/12 text-[#67E8F9] border-[#22D3EE]/30",
  cyan: "bg-[#22D3EE]/12 text-[#67E8F9] border-[#22D3EE]/30",
  violet: "bg-[#8B5CF6]/15 text-[#C4B5FD] border-[#8B5CF6]/35",
  coral: "bg-[#FB7185]/14 text-[#FDA4AF] border-[#FB7185]/35",
  green: "bg-[#34D399]/14 text-[#6EE7B7] border-[#34D399]/30",
  orange: "bg-[#FBBF24]/14 text-[#FDE68A] border-[#FBBF24]/30",
  red: "bg-[#FB7185]/15 text-[#FDA4AF] border-[#FB7185]/35",
  muted: "bg-[#1C2740] text-[#A1AEC2] border-[#2B3852]",
};

export default function Badge({ label, variant = "violet" }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${variantClasses[variant]}`}
    >
      {label}
    </span>
  );
}
