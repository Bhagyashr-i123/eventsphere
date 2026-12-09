import React from "react";
import { LucideIcon, TrendingUp, TrendingDown } from "lucide-react";

interface StatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  iconColor?: string;
  change?: number;
  subtitle?: string;
}

export default function StatCard({
  label,
  value,
  icon: Icon,
  iconColor = "#8B5CF6",
  change,
  subtitle,
}: StatCardProps) {
  const up = change !== undefined && change >= 0;
  return (
    <div
      className="group relative flex flex-col gap-4 overflow-hidden rounded-2xl border border-[#2B3852] bg-[#151D31] p-5 shadow-[0_8px_24px_rgba(4,7,17,0.38)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#3A4C6E] hover:bg-[#19233B] hover:shadow-[0_14px_32px_rgba(4,7,17,0.52)]"
      style={{
        backgroundImage: `radial-gradient(120% 90% at 100% 0%, ${iconColor}18, transparent 60%)`,
      }}
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
        style={{
          background: `linear-gradient(90deg, ${iconColor}, transparent 80%)`,
        }}
      />
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-[#A1AEC2]">
            {label}
          </p>
          <p className="text-3xl font-bold tracking-tight tabular-nums text-[#F8FAFC]">
            {value}
          </p>
        </div>
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-transform duration-200 group-hover:scale-105"
          style={{
            background: `${iconColor}1F`,
            borderColor: `${iconColor}44`,
            boxShadow: `0 0 20px ${iconColor}22`,
          }}
        >
          <Icon size={20} style={{ color: iconColor }} />
        </div>
      </div>
      {(change !== undefined || subtitle) && (
        <div className="flex items-center gap-1.5 text-xs font-medium">
          {change !== undefined && (
            <>
              {up ? (
                <TrendingUp size={13} className="text-[#34D399]" />
              ) : (
                <TrendingDown size={13} className="text-[#FB7185]" />
              )}
              <span className={up ? "text-[#34D399]" : "text-[#FB7185]"}>
                {Math.abs(change)}%
              </span>
            </>
          )}
          {subtitle && <span className="text-[#A1AEC2]">{subtitle}</span>}
        </div>
      )}
    </div>
  );
}
