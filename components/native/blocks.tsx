// Shared building blocks the route pages compose from (not route components).
import { formatPrice } from "@/lib/ui-strings";
import type { PageTable as PageTableShape } from "@/lib/content";

/** A ISO date (2026-12-16) as this site's language writes it. Deterministic (UTC). */
export function formatDay(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/**
 * A content table, rendered as a real table. When every row carries one more
 * cell than there are columns, the first cell of each row is that row's label
 * (the plan comparison) and gets a leading header column.
 */
export function PageTable({ table }: { table?: PageTableShape | null }) {
  if (!table?.rows?.length || !table.columns?.length) return null;
  const rowLabel = table.rows.every((row) => row.cells.length === table.columns.length + 1);
  return (
    <>
      <table className="ss-table">
        {table.caption ? <caption>{table.caption}</caption> : null}
        <thead>
          <tr>
            {rowLabel ? <th scope="col" /> : null}
            {table.columns.map((column) => (
              <th scope="col" key={column}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, index) => (
            <tr key={row.recordKey ?? index}>
              {rowLabel ? <th scope="row">{row.cells[0]}</th> : null}
              {row.cells.slice(rowLabel ? 1 : 0).map((cell, cellIndex) => (
                <td key={cellIndex}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {table.lastCheckedAt ? (
        <p className="psl-checked">
          Checked <time dateTime={table.lastCheckedAt}>{formatDay(table.lastCheckedAt)}</time>
        </p>
      ) : null}
    </>
  );
}

/** A tier chart's second column, indexed by the score it describes. */
export function tiersOfTable(table: PageTableShape | undefined | null): string[] {
  return table?.rows?.map((row) => row.cells[1] ?? "") ?? [];
}

export { formatPrice };
