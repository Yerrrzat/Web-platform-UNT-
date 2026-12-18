import { JoinClassForm } from "@/components/forms/JoinClassForm";
import { kk } from "@/i18n/kk";
import { requireUser } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

/** /join?code=ABC123 — the link a teacher can share. */
export default async function JoinPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  await requireUser(code ? `/join?code=${encodeURIComponent(code)}` : "/join");
  return (
    <div className="card form-card">
      <h1 style={{ marginTop: 0 }}>{kk.join.title}</h1>
      <p className="muted">{kk.join.hint}</p>
      <JoinClassForm initialCode={code ?? ""} />
    </div>
  );
}
