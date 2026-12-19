import { PracticeRunner } from "@/components/practice/PracticeRunner";
import { getDict, getLocale } from "@/i18n/server";
import { requireUser } from "@/modules/auth/session";
import { nextPracticeItem } from "@/modules/practice/service";

export const dynamic = "force-dynamic";

export default async function MistakesRedoPage() {
  const dict = await getDict();
  const locale = await getLocale();
  const user = await requireUser("/mistakes/redo");
  const mode = { kind: "mistakes" as const };
  const first = await nextPracticeItem(user, mode, [], locale);
  return (
    <>
      <h1>{dict.mistakes.title}</h1>
      <PracticeRunner mode={mode} first={first} backHref="/mistakes" />
    </>
  );
}
