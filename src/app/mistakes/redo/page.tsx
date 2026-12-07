import { PracticeRunner } from "@/components/practice/PracticeRunner";
import { kk } from "@/i18n/kk";
import { requireUser } from "@/modules/auth/session";
import { nextPracticeItem } from "@/modules/practice/service";

export const dynamic = "force-dynamic";

export default async function MistakesRedoPage() {
  const user = await requireUser("/mistakes/redo");
  const mode = { kind: "mistakes" as const };
  const first = await nextPracticeItem(user, mode);
  return (
    <>
      <h1>{kk.mistakes.title}</h1>
      <PracticeRunner mode={mode} first={first} backHref="/mistakes" />
    </>
  );
}
