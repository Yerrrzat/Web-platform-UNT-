import { JoinClassForm } from "@/components/forms/JoinClassForm";
import { ProfileForm } from "@/components/forms/ProfileForm";
import { ResendVerificationForm } from "@/components/forms/ResendVerificationForm";
import { kk } from "@/i18n/kk";
import { requireUser } from "@/modules/auth/session";
import { studentClasses } from "@/modules/classes/service";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await requireUser("/account");
  const classes = user.role === "student" ? await studentClasses(user.id) : [];
  return (
    <>
      <section className="card">
        <h2 style={{ marginTop: 0 }}>{kk.account.profile}</h2>
        <p className="muted">
          {user.email} · {kk.account.since}: {user.createdAt.toLocaleDateString("ru-RU")}
        </p>
        {!user.emailVerifiedAt && <ResendVerificationForm />}
        <ProfileForm displayName={user.displayName} grade={user.grade} locale={user.locale} />
      </section>
      {user.role === "student" && (
        <section className="card section">
          <h2 style={{ marginTop: 0 }}>{kk.join.title}</h2>
          <p className="muted">{kk.join.hint}</p>
          <JoinClassForm />
          {classes.length > 0 && (
            <>
              <h3>{kk.join.myClasses}</h3>
              <ul>
                {classes.map((c) => (
                  <li key={c.id}>
                    {c.name} · {kk.join.by}: {c.teacher.displayName}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </>
  );
}
