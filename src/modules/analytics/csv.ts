/** Builds CSV text; values with the separator, quotes or line breaks are quoted. */
export function toCsv(header: string[], rows: string[][], separator: "," | ";" = ","): string {
  const special = separator === ";" ? /[";\n\r]/ : /[",\n\r]/;
  const escape = (v: string) => (special.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return [header, ...rows].map((r) => r.map(escape).join(separator)).join("\n") + "\n";
}

/** Event data for the export: role changes used to store the email. */
export function withoutEmail(props: unknown): unknown {
  if (typeof props !== "object" || props === null || Array.isArray(props)) return props;
  return Object.fromEntries(Object.entries(props).filter(([key]) => key !== "email"));
}

/** CSV that Excel opens correctly with Cyrillic: semicolons and a UTF-8 BOM. */
export function toExcelCsv(header: string[], rows: string[][]): string {
  return "\uFEFF" + toCsv(header, rows, ";");
}
