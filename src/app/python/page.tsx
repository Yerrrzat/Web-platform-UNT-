import { CodePanel } from "@/components/code/CodePanel";
import { getDict } from "@/i18n/server";

/** Python sandbox: run any code in the browser (for practice and for lessons). */
export default async function PythonPage() {
  const dict = await getDict();
  return (
    <>
      <h1>{dict.code.pageTitle}</h1>
      <p className="muted">{dict.code.pageIntro}</p>
      <CodePanel draftKey="sandbox" mode="inline" />
    </>
  );
}
