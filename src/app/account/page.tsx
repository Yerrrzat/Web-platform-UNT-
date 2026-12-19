import { JoinClassForm } from "@/components/forms/JoinClassForm";
import { ProfileForm } from "@/components/forms/ProfileForm";
import { ResendVerificationForm } from "@/components/forms/ResendVerificationForm";
import { formatDate } from "@/i18n/format";
import { getDict, getLocale } from "@/i18n/server";
import { requireUser } from "@/modules/auth/session";
import { studentClasses } from "@/modules/classes/service";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const dict = await getDict();
  const locale = await getLocale();
  const user = await requireUser("/account");
  const classes = user.role === "student" ? await studentClasses(user.id) : [];
  return (
    <>
      <section className="card">
        <h2 style={{ marginTop: 0 }}>{dict.account.profile}</h2>
        <p className="muted">
          {user.email} · {dict.account.since}: {formatDate(user.createdAt, locale)}
        </p>
        {!user.emailVerifiedAt && <ResendVerificationForm />}
        <ProfileForm displayName={user.displayName} grade={user.grade} locale={user.locale} />
      </section>
      {user.role === "student" && (
        <section className="card section">
          <h2 style={{ marginTop: 0 }}>{dict.join.title}</h2>
          <p className="muted">{dict.join.hint}</p>
          <JoinClassForm />
          {classes.length > 0 && (
            <>
              <h3>{dict.join.myClasses}</h3>
              <ul>
                {classes.map((c) => (
                  <li key={c.id}>
                    {c.name} · {dict.join.by}: {c.teacher.displayName}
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
