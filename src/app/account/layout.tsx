import { AccountNav } from "@/components/AccountNav";
import { kk } from "@/i18n/kk";
import { requireUser } from "@/modules/auth/session";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  await requireUser("/account");
  return (
    <>
      <header className="page-head" style={{ marginBottom: 20 }}>
        <h1>{kk.account.title}</h1>
      </header>
      <AccountNav />
      <div className="account">{children}</div>
    </>
  );
}
