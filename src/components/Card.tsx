import React from "react";

interface CardProps {
  children: React.ReactNode;
  className?: string;
  title?: string;
  action?: React.ReactNode;
}

export default function Card({ children, className = "", title, action }: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-[#2B3852] bg-[#151D31] text-[#F8FAFC] shadow-[0_8px_28px_rgba(4,7,17,0.4)] transition-all duration-200 ${className}`}
    >
      {(title || action) && (
        <div className="flex items-center justify-between border-b border-[#2B3852] px-6 py-4">
          {title && <h3 className="font-semibold text-[#F8FAFC]">{title}</h3>}
          {action && <div>{action}</div>}
        </div>
      )}
      <div className="p-6">{children}</div>
    </div>
  );
}
