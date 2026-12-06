import React from "react";
import { LucideIcon, TrendingUp, TrendingDown } from "lucide-react";

interface StatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  iconColor?: string;
  change?: number; // percent, positive = up
  subtitle?: string;
}

export default function StatCard({ label, value, icon: Icon, iconColor = "var(--color-blue)", change, subtitle }: StatCardProps) {
  const up = change !== undefined && change >= 0;
  return (
    <div className="rounded-2xl p-5 flex flex-col gap-4 transition-all hover:translate-y-[-1px]"
      style={{ background: "var(--color-card)", border: "1px solid var(--color-border)", boxShadow: "0 4px 24px rgba(0,0,0,0.3)" }}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium mb-1" style={{ color: "var(--color-muted)" }}>{label}</p>
          <p className="text-3xl font-bold tracking-tight" style={{ color: "var(--color-text)" }}>{value}</p>
        </div>
        <div className="w-11 h-11 rounded-xl flex items-center justify-center"
          style={{ background: `${iconColor}18`, border: `1px solid ${iconColor}30` }}>
          <Icon size={20} style={{ color: iconColor }} />
        </div>
      </div>
      {(change !== undefined || subtitle) && (
        <div className="flex items-center gap-1.5 text-xs font-medium">
          {change !== undefined && (
            <>
              {up ? <TrendingUp size={13} className="text-emerald-400" /> : <TrendingDown size={13} className="text-red-400" />}
              <span className={up ? "text-emerald-400" : "text-red-400"}>{Math.abs(change)}%</span>
            </>
          )}
          {subtitle && <span style={{ color: "var(--color-muted)" }}>{subtitle}</span>}
        </div>
      )}
    </div>
  );
}
