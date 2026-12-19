import Link from "next/link";
import { CreateClassForm } from "@/components/forms/CreateClassForm";
import { getDict } from "@/i18n/server";
import { requireTeacher } from "@/modules/auth/session";
import { listTeacherClasses } from "@/modules/classes/service";

export const dynamic = "force-dynamic";

export default async function TeacherPage() {
  const dict = await getDict();
  const t = dict.teacher;
  const teacher = await requireTeacher("/teacher");
  const classes = await listTeacherClasses(teacher.id);
  return (
    <>
      <h1>{t.title}</h1>
      <p className="muted">{t.intro}</p>
      <section className="card section">
        <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>{t.newClass}</h2>
        <CreateClassForm />
      </section>
      {classes.length === 0 ? (
        <p className="muted">{t.empty}</p>
      ) : (
        <div className="grid" style={{ marginTop: 16 }}>
          {classes.map((c) => (
            <div key={c.id} className="card" data-testid="class-card">
              <h2 style={{ margin: "0 0 6px" }}>{c.name}</h2>
              <p className="muted" style={{ margin: "0 0 4px" }}>
                {c._count.members} {t.students(c._count.members)} · {c._count.assignments} {t.assignments(c._count.assignments)}
              </p>
              <p style={{ margin: "0 0 12px" }}>
                {t.code}: <strong>{c.joinCode}</strong>
              </p>
              <Link className="btn btn-small" href={`/teacher/${c.id}`}>
                {t.open}
              </Link>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
