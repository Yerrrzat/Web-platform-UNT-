import Link from "next/link";
import { ContentNote } from "@/components/ContentNote";
import { DemoRunner } from "@/components/practice/DemoRunner";
import { getDict, getLocale } from "@/i18n/server";
import { getDemoItems } from "@/modules/demo/demo";

export const dynamic = "force-dynamic";

/** FR-04: try the platform without registration. */
export default async function DemoPage() {
  const dict = await getDict();
  const locale = await getLocale();
  const items = await getDemoItems(locale);
  return (
    <>
      <h1>{dict.demo.title}</h1>
      <p className="muted">{dict.demo.intro}</p>
      <ContentNote />
      {items.length === 0 ? (
        <p>
          {dict.demo.empty} <Link href="/register">{dict.demo.signup}</Link>
        </p>
      ) : (
        <DemoRunner items={items} />
      )}
    </>
  );
}
