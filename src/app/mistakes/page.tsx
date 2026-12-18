import Link from "next/link";
import { kk } from "@/i18n/kk";
import { requireUser } from "@/modules/auth/session";
import { listMistakes } from "@/modules/practice/service";

export const dynamic = "force-dynamic";

const t = kk.mistakes;

/** Mistakes review: items whose latest answer was not fully correct. */
export default async function MistakesPage() {
  const user = await requireUser("/mistakes");
  const mistakes = await listMistakes(user.id);
  return (
    <>
      <h1>{t.title}</h1>
      <p className="muted">{t.intro}</p>
      {mistakes.length === 0 ? (
        <div className="card section">
          <p style={{ margin: 0 }}>{t.empty}</p>
        </div>
      ) : (
        <>
          <p>
            <strong data-testid="mistakes-count">{mistakes.length}</strong> {t.count} ·{" "}
            <Link className="btn" href="/mistakes/redo">
              {t.redo}
            </Link>
          </p>
          <div className="card table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>{kk.practice.from}</th>
                  <th>{kk.admin.topic}</th>
                  <th>{kk.admin.item}</th>
                </tr>
              </thead>
              <tbody>
                {mistakes.map((m) => (
                  <tr key={m.itemId}>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {m.versionNumber} · {m.position}
                    </td>
                    <td>{m.topic}</td>
                    <td>{m.text}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
