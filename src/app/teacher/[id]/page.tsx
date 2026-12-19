import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDate } from "@/i18n/format";
import { getDict, getLocale } from "@/i18n/server";
import { prisma } from "@/lib/db";
import { requireTeacher } from "@/modules/auth/session";
import { assignAction, removeMemberAction, unassignAction } from "@/modules/classes/actions";
import { classResults, getTeacherClass } from "@/modules/classes/service";

export const dynamic = "force-dynamic";

/** One class: join code, assignments, results table, class topics. */
export default async function TeacherClassPage({ params }: { params: Promise<{ id: string }> }) {
  const dict = await getDict();
  const locale = await getLocale();
  const t = dict.teacher;
  const { id } = await params;
  const teacher = await requireTeacher(`/teacher/${id}`);
  const c = await getTeacherClass(id, teacher.id, teacher.role === "admin").catch(() => null);
  if (!c) notFound();
  const [results, versions] = await Promise.all([
    classResults(c, locale),
    prisma.testVersion.findMany({ where: { status: "published" }, orderBy: { number: "asc" }, select: { id: true, number: true } }),
  ]);
  const assignedIds = new Set(c.assignments.map((a) => a.versionId));
  const appUrl = (process.env.APP_URL || "").replace(/\/+$/, "");

  return (
    <>
      <p>
        <Link href="/teacher">{t.back}</Link>
      </p>
      <h1>{c.name}</h1>
      <section className="card section">
        <p style={{ margin: 0 }} className="muted">
          {t.code}
        </p>
        <p className="join-code" data-testid="join-code" style={{ margin: "4px 0" }}>
          {c.joinCode}
        </p>
        <p className="muted small" style={{ margin: 0 }}>
          {t.codeHint} {t.joinLink}: <code>{appUrl}/join?code={c.joinCode}</code>
        </p>
      </section>

      <section className="card section">
        <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>{t.assign}</h2>
        <form action={assignAction} className="inline-form">
          <input type="hidden" name="classroomId" value={c.id} />
          <div className="field">
            <label htmlFor="versionId">{t.version}</label>
            <select id="versionId" name="versionId" required>
              {versions
                .filter((v) => !assignedIds.has(v.id))
                .map((v) => (
                  <option key={v.id} value={v.id}>
                    {dict.version(v.number)}
                  </option>
                ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="dueAt">{t.due}</label>
            <input id="dueAt" name="dueAt" type="date" />
          </div>
          <button className="btn">{t.assignBtn}</button>
        </form>
        {c.assignments.length === 0 ? (
          <p className="muted">{t.noAssignments}</p>
        ) : (
          <ul className="log">
            {c.assignments.map((a) => (
              <li key={a.id}>
                <form action={unassignAction} className="row-tight">
                  <input type="hidden" name="classroomId" value={c.id} />
                  <input type="hidden" name="versionId" value={a.versionId} />
                  <strong>{dict.version(a.version.number)}</strong>
                  {a.dueAt && (
                    <span className="muted small">
                      {t.dueAt}: {formatDate(a.dueAt, locale)}
                    </span>
                  )}
                  <button className="link-button small">{t.remove}</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card section table-wrap">
        <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>
          {t.results} · {c.members.length} {t.students(c.members.length)}
        </h2>
        {c.members.length === 0 ? (
          <p className="muted">{t.noStudents}</p>
        ) : (
          <table className="data" data-testid="class-results">
            <thead>
              <tr>
                <th>{t.student}</th>
                {c.assignments.map((a) => (
                  <th key={a.id}>{dict.version(a.version.number)}</th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {c.members.map((m) => (
                <tr key={m.userId}>
                  <td>
                    {m.user.displayName}
                    <br />
                    <span className="muted small">{m.user.email}</span>
                  </td>
                  {c.assignments.map((a) => {
                    const cell = results.cell(m.userId, a.versionId);
                    return <td key={a.id}>{cell ? `${cell.score}/${cell.max}` : t.notDone}</td>;
                  })}
                  <td>
                    <form action={removeMemberAction}>
                      <input type="hidden" name="classroomId" value={c.id} />
                      <input type="hidden" name="userId" value={m.userId} />
                      <button className="link-button small">{t.remove}</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="card section">
        <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>{t.classTopics}</h2>
        {results.topics.length === 0 ? (
          <p className="muted">{t.noResults}</p>
        ) : (
          results.topics.map((tp) => (
            <div key={tp.code} className={`bar-row ${tp.weakest ? "weakest" : ""}`}>
              <span className="bar-label">{tp.name}</span>
              <div className="bar">
                <div className="bar-fill" style={{ width: `${tp.percent}%` }} />
              </div>
              <span className="small">{tp.percent}%</span>
            </div>
          ))
        )}
      </section>
    </>
  );
}
