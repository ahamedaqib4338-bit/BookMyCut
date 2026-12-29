import type { ReactNode } from "react";

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
}

/** A table on wide screens and stacked cards on narrow ones. */
export function DataTable<T extends { id: string }>({
  rows,
  columns,
  actions,
}: {
  rows: T[];
  columns: Column<T>[];
  actions?: (row: T) => ReactNode;
}) {
  return (
    <>
      <div className="card hidden overflow-x-auto shadow-card xl:block">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-line text-muted">
              {columns.map((c) => (
                <th key={c.header} scope="col" className="whitespace-nowrap px-5 py-3.5 font-medium">
                  {c.header}
                </th>
              ))}
              {actions && (
                <th scope="col" className="px-5 py-3.5">
                  <span className="sr-only">Actions</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id} className="transition-colors hover:bg-ivory">
                {columns.map((c) => (
                  <td key={c.header} className={`px-5 py-3.5 ${c.className ?? ""}`}>
                    {c.cell(r)}
                  </td>
                ))}
                {actions && (
                  <td className="px-5 py-3.5">
                    <div className="flex justify-end gap-2">{actions(r)}</div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="space-y-3 xl:hidden">
        {rows.map((r) => {
          const buttons = actions?.(r);
          return (
            <li key={r.id} className="card p-5">
              <dl className="space-y-2 text-sm">
                {columns.map((c) => (
                  <div key={c.header} className="flex items-start justify-between gap-4">
                    <dt className="shrink-0 text-muted">{c.header}</dt>
                    <dd className="text-right">{c.cell(r)}</dd>
                  </div>
                ))}
              </dl>
              {buttons && <div className="mt-4 flex flex-wrap gap-2 empty:hidden">{buttons}</div>}
            </li>
          );
        })}
      </ul>
    </>
  );
}
