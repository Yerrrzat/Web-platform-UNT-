import { AccountNav } from "@/components/AccountNav";
import { getDict } from "@/i18n/server";
import { requireUser } from "@/modules/auth/session";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const dict = await getDict();
  await requireUser("/account");
  return (
    <>
      <header className="page-head" style={{ marginBottom: 20 }}>
        <h1>{dict.account.title}</h1>
      </header>
      <AccountNav />
      <div className="account">{children}</div>
    </>
  );
}
