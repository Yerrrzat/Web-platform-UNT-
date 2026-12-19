/** Freemium rules and subscription dates (FR-11, FR-12). Pure functions. */

export type PlanId = "monthly" | "until_unt";

/** Prices are a pilot hypothesis (docs/01): checked by the conversion metric. The names are in src/i18n. */
export const PLANS: Record<PlanId, { priceKzt: number }> = {
  monthly: { priceKzt: 1990 },
  until_unt: { priceKzt: 9990 },
};

export type SubscriptionLike = {
  status: "active" | "expired" | "cancelled";
  paidUntil: Date;
};

/** Cancelled subscriptions keep working until the paid period ends. */
export function isSubscriptionActive(sub: SubscriptionLike | null | undefined, now: Date): boolean {
  if (!sub) return false;
  if (sub.status === "expired") return false;
  return sub.paidUntil.getTime() > now.getTime();
}

/** End of the paid period: +30 days, or 30 June (end of the UNT season). */
export function computePaidUntil(plan: PlanId, from: Date): Date {
  if (plan === "monthly") return new Date(from.getTime() + 30 * 24 * 60 * 60 * 1000);
  const year = from.getUTCMonth() >= 6 ? from.getUTCFullYear() + 1 : from.getUTCFullYear();
  return new Date(Date.UTC(year, 5, 30, 23, 59, 59));
}

/** Extending an active subscription starts from its current end, not from today. */
export function renewalStart(current: SubscriptionLike | null | undefined, now: Date): Date {
  return isSubscriptionActive(current, now) ? current!.paidUntil : now;
}

export type VersionAccessInfo = { access: "free" | "premium" };

export function canOpenVersion(version: VersionAccessInfo, hasActiveSubscription: boolean): boolean {
  return version.access === "free" || hasActiveSubscription;
}

/** Everything that opens premium content for a user. */
export type AccessContext = {
  hasSubscription: boolean;
  /** versions a teacher assigned to one of the student's classes (open without a subscription) */
  assignedVersionIds: ReadonlySet<string>;
  role: "student" | "teacher" | "admin";
};

export const NO_ACCESS: AccessContext = { hasSubscription: false, assignedVersionIds: new Set(), role: "student" };

/** Free versions are open to all; premium ones with a subscription, a class assignment, or to teachers and admins. */
export function canOpen(version: VersionAccessInfo & { id: string }, ctx: AccessContext): boolean {
  return (
    canOpenVersion(version, ctx.hasSubscription) ||
    ctx.role === "teacher" ||
    ctx.role === "admin" ||
    ctx.assignedVersionIds.has(version.id)
  );
}

/** Practice by topic and the full item bank are a subscription feature (teachers and admins too). */
export function canPractice(ctx: AccessContext): boolean {
  return ctx.hasSubscription || ctx.role === "teacher" || ctx.role === "admin";
}
