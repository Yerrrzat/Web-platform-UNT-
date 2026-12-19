"use server";

import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { getLocale } from "@/i18n/server";
import { getCurrentUser } from "@/modules/auth/session";
import { secureCookies } from "@/modules/auth/token";
import { checkDemoAnswer } from "@/modules/demo/demo";
import { trackEvent } from "@/modules/events/track";
import { createReport, ReportError } from "@/modules/reports/service";
import { SessionError } from "@/modules/session/service";
import type { TopicProgress } from "./rules";
import { checkPracticeAnswer, nextPracticeItem, oneTopicProgress, type CheckResult, type PracticeItem, type PracticeMode } from "./service";

/** Calls from the practice, mistakes and demo screens. Errors come back as codes, not exceptions. */

type Fail = { error: "login" | "subscription" | "forbidden" | "not_found" | "bad_request" | "server" };

function fail(e: unknown): Fail {
  if (e instanceof SessionError) {
    if (e.code === "subscription_required") return { error: "subscription" };
    if (e.code === "forbidden") return { error: "forbidden" };
    if (e.code === "not_found") return { error: "not_found" };
    if (e.code === "bad_request") return { error: "bad_request" };
  }
  console.error(e);
  return { error: "server" };
}

function validMode(mode: PracticeMode): PracticeMode {
  if (mode?.kind === "mistakes") return { kind: "mistakes" };
  if (mode?.kind === "topic" && typeof mode.topic === "string" && /^[A-Z]{2,8}$/.test(mode.topic)) return { kind: "topic", topic: mode.topic };
  throw new SessionError("bad_request", 400, "Bad mode");
}

export async function nextItemAction(mode: PracticeMode, skip: string[]): Promise<{ item: PracticeItem | null } | Fail> {
  const user = await getCurrentUser();
  if (!user) return { error: "login" };
  try {
    return { item: await nextPracticeItem(user, validMode(mode), skip.slice(-500), await getLocale()) };
  } catch (e) {
    return fail(e);
  }
}

export async function checkAction(mode: PracticeMode, itemId: string, response: unknown): Promise<{ result: CheckResult; progress: (TopicProgress & { total: number }) | null } | Fail> {
  const user = await getCurrentUser();
  if (!user) return { error: "login" };
  try {
    const valid = validMode(mode);
    const result = await checkPracticeAnswer(user, valid, itemId, response);
    return { result, progress: valid.kind === "topic" ? await oneTopicProgress(user.id, valid.topic) : null };
  } catch (e) {
    return fail(e);
  }
}

/** FR-04: guests check demo items; nothing is stored. */
export async function demoCheckAction(itemId: string, response: unknown): Promise<{ result: CheckResult } | Fail> {
  try {
    return { result: await checkDemoAnswer(itemId, response) };
  } catch (e) {
    return fail(e);
  }
}

/** Anonymous random id of a guest in the demo, so the funnel counts visitors, not page loads. No personal data. */
const VISITOR_COOKIE = "demo_vid";

async function demoVisitor(): Promise<string> {
  const jar = await cookies();
  const known = jar.get(VISITOR_COOKIE)?.value;
  if (known && /^[0-9a-f-]{36}$/.test(known)) return known;
  const id = randomUUID();
  jar.set(VISITOR_COOKIE, id, { httpOnly: true, sameSite: "lax", secure: secureCookies(), path: "/", maxAge: 60 * 60 * 24 * 365 });
  return id;
}

export async function demoEventAction(kind: "start" | "finish", score?: number) {
  const user = await getCurrentUser();
  const visitor = await demoVisitor();
  await trackEvent(kind === "start" ? "demo_start" : "demo_finish", user?.id ?? null, kind === "finish" ? { score, visitor } : { visitor });
}

/** FR-18: a logged-in user reports a mistake in an item. */
export async function reportAction(itemId: string, comment: string): Promise<{ ok: true } | { error: "login" | "too_short" | "too_many" | "server" }> {
  const user = await getCurrentUser();
  if (!user) return { error: "login" };
  try {
    const report = await createReport(user.id, String(itemId), String(comment ?? ""));
    await trackEvent("error_report", user.id, { reportId: report.id, itemId });
    return { ok: true };
  } catch (e) {
    if (e instanceof ReportError && (e.code === "too_short" || e.code === "too_many")) return { error: e.code };
    console.error(e);
    return { error: "server" };
  }
}
