import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

/** Product analytics events (FR-16). */
export type EventName =
  | "registration"
  | "login"
  | "test_start"
  | "test_finish"
  | "paywall_view"
  | "checkout_start"
  | "payment"
  | "admin_version_change"
  | "admin_import"
  | "demo_start"
  | "demo_finish"
  | "error_report"
  | "class_join";

/** Analytics must never break what the user is doing: a failed write is only logged. */
export async function trackEvent(
  name: EventName,
  userId: string | null,
  props: Record<string, unknown> = {},
) {
  try {
    await prisma.event.create({
      data: { name, userId, props: props as Prisma.InputJsonValue },
    });
  } catch (e) {
    console.error(`event ${name} was not saved`, e);
  }
}
