import { CodePanel } from "@/components/code/CodePanel";
import { kk } from "@/i18n/kk";

/** Python sandbox: run any code in the browser (for practice and for lessons). */
export default function PythonPage() {
  return (
    <>
      <h1>{kk.code.pageTitle}</h1>
      <p className="muted">{kk.code.pageIntro}</p>
      <CodePanel draftKey="sandbox" mode="inline" />
    </>
  );
}
