import { PasswordForm } from "@/components/forms/PasswordForm";
import { getDict } from "@/i18n/server";

export default async function SecurityPage() {
  const dict = await getDict();
  return (
    <section className="card">
      <h2 style={{ marginTop: 0 }}>{dict.account.security}</h2>
      <PasswordForm />
    </section>
  );
}
