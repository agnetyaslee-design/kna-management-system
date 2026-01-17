type SummaryRow = [string, string | number];

type ColumnDef = {
  key: string;
  label?: string;
  align?: "left" | "right" | "center";
};

type ExportOptions = {
  filename: string;
  title?: string;
  subtitle?: string;
  columns?: ColumnDef[];
  summary?: SummaryRow[];
};

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const toTitle = (key: string) =>
  key
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();

const getDefaultColumns = <T extends Record<string, unknown>>(
  row: T
): ColumnDef[] =>
  Object.keys(row).map((key) => ({
    key,
    label: toTitle(key),
  }));

const formatCell = (value: unknown) => {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  if (value instanceof Date) return value.toLocaleDateString("th-TH");
  return String(value);
};

export function exportTableToExcel<T extends Record<string, unknown>>(
  rows: T[],
  options: ExportOptions
) {
  if (!rows || rows.length === 0) return;

  const columns = options.columns ?? getDefaultColumns(rows[0]);
  const now = new Date().toLocaleString("th-TH");
  const title = options.title ? escapeHtml(options.title) : "";
  const subtitle = escapeHtml(options.subtitle || `Generated: ${now}`);
  const dateStamp = new Date().toISOString().split("T")[0];

  const headerRow = columns
    .map((col) => `<th>${escapeHtml(col.label || toTitle(col.key))}</th>`)
    .join("");

  const bodyRows = rows
    .map((row) => {
      const cells = columns
        .map((col) => {
          const value = formatCell(row[col.key]);
          const isNumber = typeof row[col.key] === "number";
          const align = col.align || (isNumber ? "right" : "left");
          return `<td class="${align}">${escapeHtml(value)}</td>`;
        })
        .join("");
      return `<tr>${cells}</tr>`;
    })
    .join("");

  const summaryRows = (options.summary || [])
    .map(
      ([label, value]) =>
        `<tr><td class="label">${escapeHtml(label)}</td><td class="right">${escapeHtml(
          formatCell(value)
        )}</td></tr>`
    )
    .join("");

  const html = `<!doctype html>
<html>
  <head>
    <meta charset="UTF-8" />
    <style>
      body { font-family: "Segoe UI", Tahoma, Arial, sans-serif; color: #0f172a; }
      .title { font-size: 16px; font-weight: 700; margin: 0 0 4px; }
      .subtitle { font-size: 12px; color: #64748b; margin: 0 0 12px; }
      table { border-collapse: collapse; width: 100%; }
      th, td { border: 1px solid #e2e8f0; padding: 6px 8px; font-size: 12px; }
      th { background: #f1f5f9; color: #475569; text-transform: uppercase; letter-spacing: 0.08em; font-size: 11px; }
      tbody tr:nth-child(even) { background: #f8fafc; }
      td.right { text-align: right; }
      td.center { text-align: center; }
      .summary { margin-top: 14px; width: 50%; }
      .summary td.label { background: #f8fafc; font-weight: 600; }
    </style>
  </head>
  <body>
    ${title ? `<div class="title">${title}</div>` : ""}
    <div class="subtitle">${subtitle}</div>
    <table>
      <thead>
        <tr>${headerRow}</tr>
      </thead>
      <tbody>
        ${bodyRows}
      </tbody>
    </table>
    ${summaryRows ? `<table class="summary">${summaryRows}</table>` : ""}
  </body>
</html>`;

  const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${options.filename}_${dateStamp}.xls`;
  link.click();
  URL.revokeObjectURL(url);
}
