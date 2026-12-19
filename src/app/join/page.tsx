import { JoinClassForm } from "@/components/forms/JoinClassForm";
import { getDict } from "@/i18n/server";
import { requireUser } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

/** /join?code=ABC123 — the link a teacher can share. */
export default async function JoinPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const dict = await getDict();
  const { code } = await searchParams;
  await requireUser(code ? `/join?code=${encodeURIComponent(code)}` : "/join");
  return (
    <div className="card form-card">
      <h1 style={{ marginTop: 0 }}>{dict.join.title}</h1>
      <p className="muted">{dict.join.hint}</p>
      <JoinClassForm initialCode={code ?? ""} />
    </div>
  );
}
