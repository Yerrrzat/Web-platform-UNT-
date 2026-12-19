/**
 * Renders the question part of an item: text, Python code, tables, images, context block (FR-07).
 * The items are in Kazakh in every interface language, so they are marked as such for screen readers.
 */

export type TableData = { headers: string[]; rows: string[][] };

/** One piece of item content, in the order it appears in the question. */
export type ContentBlock =
  | { type: "text"; text: string }
  | { type: "code"; code: string }
  | ({ type: "table" } & TableData)
  | { type: "image"; src: string };

export type LeftItem = { id: string; text: string; code?: string; images?: string[] };

export type ItemBodyData = {
  text: string;
  code?: string;
  table?: TableData;
  blocks?: ContentBlock[];
  context?: { title?: string; text?: string; table?: TableData; blocks?: ContentBlock[] };
  left?: LeftItem[];
};

export type OptionData = { id: string; text: string; images?: string[] };

/** Images of the test content are served by /api/media (logged-in users only). */
export function mediaUrl(src: string) {
  return `/api/media/${encodeURIComponent(src)}`;
}

export function ItemImage({ src }: { src: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- content images have unknown sizes
  return <img className="item-img" src={mediaUrl(src)} alt="" loading="lazy" />;
}

function DataTable({ table }: { table: TableData }) {
  return (
    <div className="table-wrap">
      <table className="data">
        <thead>
          <tr>
            {table.headers.map((h, i) => (
              <th key={i}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Blocks({ blocks }: { blocks: ContentBlock[] }) {
  return (
    <>
      {blocks.map((b, i) => {
        if (b.type === "text") return <p key={i} className="item-text">{b.text}</p>;
        if (b.type === "code") return <pre key={i} className="code">{b.code}</pre>;
        if (b.type === "table") return <DataTable key={i} table={b} />;
        return <ItemImage key={i} src={b.src} />;
      })}
    </>
  );
}

export function ItemBody({ body }: { body: ItemBodyData }) {
  return (
    <div lang="kk">
      {body.context && (
        <div className="context-box">
          {body.context.title && <strong>{body.context.title}</strong>}
          {body.context.text && <p style={{ margin: "6px 0" }}>{body.context.text}</p>}
          {body.context.table && <DataTable table={body.context.table} />}
          {body.context.blocks && <Blocks blocks={body.context.blocks} />}
        </div>
      )}
      {body.text && <p className="item-text">{body.text}</p>}
      {body.code && <pre className="code">{body.code}</pre>}
      {body.table && <DataTable table={body.table} />}
      {body.blocks && <Blocks blocks={body.blocks} />}
    </div>
  );
}
