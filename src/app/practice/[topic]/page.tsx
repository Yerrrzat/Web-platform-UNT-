import { notFound, redirect } from "next/navigation";
import { PracticeRunner } from "@/components/practice/PracticeRunner";
import { getDict, getLocale } from "@/i18n/server";
import { requireUser } from "@/modules/auth/session";
import { canPractice } from "@/modules/billing/access";
import { getAccessContext } from "@/modules/billing/service";
import { TOPICS, topicName } from "@/modules/content/topics";
import { nextPracticeItem, oneTopicProgress } from "@/modules/practice/service";

export const dynamic = "force-dynamic";

export default async function PracticeTopicPage({ params }: { params: Promise<{ topic: string }> }) {
  const dict = await getDict();
  const locale = await getLocale();
  const { topic } = await params;
  const info = TOPICS.find((t) => t.code === topic);
  if (!info) notFound();
  const user = await requireUser(`/practice/${topic}`);
  if (!canPractice(await getAccessContext(user))) redirect("/account/subscription?from=practice");
  const mode = { kind: "topic" as const, topic };
  const [first, progress] = await Promise.all([nextPracticeItem(user, mode, [], locale), oneTopicProgress(user.id, topic)]);
  return (
    <>
      <h1>{topicName(info, locale)}</h1>
      <PracticeRunner mode={mode} first={first} backHref="/practice" startProgress={progress} />
      <p className="muted small">{dict.practice.progressHint}</p>
    </>
  );
}
