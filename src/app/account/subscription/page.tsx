import { formatDate, formatMoney } from "@/i18n/format";
import { getDict, getLocale } from "@/i18n/server";
import { requireUser } from "@/modules/auth/session";
import { isSubscriptionActive, PLANS, type PlanId } from "@/modules/billing/access";
import { cancelAction, checkoutAction } from "@/modules/billing/actions";
import { getSubscription, listPayments, paymentsOpen } from "@/modules/billing/service";
import { trackEvent } from "@/modules/events/track";

export const dynamic = "force-dynamic";

export default async function SubscriptionPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  const dict = await getDict();
  const locale = await getLocale();
  const t = dict.account;
  const user = await requireUser("/account/subscription");
  const { from } = await searchParams;
  if (from === "paywall") await trackEvent("paywall_view", user.id);

  const [sub, payments] = await Promise.all([getSubscription(user.id), listPayments(user.id)]);
  const active = isSubscriptionActive(sub, new Date());
  const open = paymentsOpen();

  return (
    <>
      <section className="card">
        <h2 style={{ marginTop: 0 }}>{t.subscription}</h2>
        {from === "paywall" && <div className="notice">{t.paywallNote}</div>}
        {active && sub ? (
          <div className="success" data-testid="sub-status">
            {sub.status === "cancelled" ? t.subCancelled : t.subActive}: {dict.plans[sub.plan as PlanId].title} ·{" "}
            {t.paidUntil(formatDate(sub.paidUntil, locale))}
          </div>
        ) : (
          <p className="muted" data-testid="sub-status">{t.subNone}</p>
        )}
        {active && sub?.status === "active" && (
          <form action={cancelAction}>
            <button className="btn btn-secondary">{t.cancel}</button>
          </form>
        )}
      </section>

      <section className="section">
        <h2>{t.plans}</h2>
        <div className="grid">
          {(Object.keys(PLANS) as PlanId[]).map((id) => (
            <form key={id} action={checkoutAction} className={`card price-card ${id === "until_unt" ? "featured" : ""}`}>
              <strong>{dict.plans[id].title}</strong>
              <div className="price">{formatMoney(PLANS[id].priceKzt, locale)}</div>
              <p className="muted">{dict.plans[id].note}</p>
              <input type="hidden" name="plan" value={id} />
              <button className="btn" disabled={!open}>{t.payTest}</button>
            </form>
          ))}
        </div>
        <p className="muted small">{open ? t.testModeNote : t.paymentsClosed}</p>
      </section>

      <section className="section card">
        <h2 style={{ marginTop: 0 }}>{t.payments}</h2>
        {payments.length === 0 ? (
          <p className="muted">{t.noPayments}</p>
        ) : (
          <div className="table-wrap">
            <table className="list">
              <thead>
                <tr>
                  <th>{t.date}</th>
                  <th>{t.plan}</th>
                  <th>{t.amount}</th>
                  <th>{t.status}</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td>{formatDate(p.createdAt, locale)}</td>
                    <td>{dict.plans[p.subscription.plan as PlanId].title}</td>
                    <td>{formatMoney(p.amountKzt, locale)}</td>
                    <td>{p.status === "succeeded" ? "✓" : p.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
