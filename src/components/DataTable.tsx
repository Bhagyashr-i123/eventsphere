import React from "react";

interface Column<T> {
  key: keyof T | string;
  label: string;
  render?: (row: T) => React.ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  emptyMessage?: string;
  loading?: boolean;
}

export default function DataTable<T extends { id?: string | number }>({ columns, data, emptyMessage = "No records found.", loading }: DataTableProps<T>) {
  return (
    <div className="overflow-x-auto rounded-xl" style={{ border: "1px solid var(--color-border)" }}>
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr style={{ background: "var(--color-sidebar)", borderBottom: "1px solid var(--color-border)" }}>
            {columns.map(col => (
              <th key={String(col.key)} className={`px-4 py-3 text-left font-semibold text-xs uppercase tracking-wider ${col.className ?? ""}`}
                style={{ color: "var(--color-muted)" }}>
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-10 text-center" style={{ color: "var(--color-muted)" }}>
                Loading…
              </td>
            </tr>
          ) : data.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-10 text-center" style={{ color: "var(--color-muted)" }}>
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map((row, i) => (
              <tr key={row.id ?? i}
                className="transition-colors hover:bg-white/[0.02]"
                style={{ borderBottom: "1px solid var(--color-border)" }}>
                {columns.map(col => (
                  <td key={String(col.key)} className={`px-4 py-3 ${col.className ?? ""}`} style={{ color: "var(--color-text)" }}>
                    {col.render ? col.render(row) : String((row as any)[col.key] ?? "")}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
