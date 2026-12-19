import { getDict } from "@/i18n/server";
import { prisma } from "@/lib/db";
import { setRoleAction } from "@/modules/content/actions";

export const dynamic = "force-dynamic";

/** Teacher role management. */
export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const dict = await getDict();
  const t = dict.admin;
  const { q = "" } = await searchParams;
  const query = q.trim().toLowerCase();
  const users = await prisma.user.findMany({
    where: query ? { email: { contains: query } } : { role: { in: ["teacher", "admin"] } },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, email: true, displayName: true, role: true },
  });
  return (
    <>
      <h1>{t.users}</h1>
      <p className="muted">{t.usersIntro}</p>
      <form className="inline-form" style={{ marginBottom: 12 }}>
        <div className="field">
          <label htmlFor="q">{t.search}</label>
          <input id="q" name="q" type="search" defaultValue={q} />
        </div>
        <button className="btn btn-secondary">🔍</button>
      </form>
      {users.length === 0 ? (
        <p className="muted">{t.usersEmpty}</p>
      ) : (
        <div className="card table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Email</th>
                <th>{dict.auth.name}</th>
                <th>{t.role}</th>
                <th>{t.actions}</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} data-testid={`user-${u.email}`}>
                  <td>{u.email}</td>
                  <td>{u.displayName}</td>
                  <td>{t.roles[u.role]}</td>
                  <td>
                    {u.role !== "admin" && (
                      <form action={setRoleAction}>
                        <input type="hidden" name="userId" value={u.id} />
                        <input type="hidden" name="role" value={u.role === "teacher" ? "student" : "teacher"} />
                        <button className="btn btn-small btn-secondary">{u.role === "teacher" ? t.makeStudent : t.makeTeacher}</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
