import Link from "next/link";
import { DemoRunner } from "@/components/practice/DemoRunner";
import { kk } from "@/i18n/kk";
import { getDemoItems } from "@/modules/demo/demo";

export const dynamic = "force-dynamic";

/** FR-04: try the platform without registration. */
export default async function DemoPage() {
  const items = await getDemoItems();
  return (
    <>
      <h1>{kk.demo.title}</h1>
      <p className="muted">{kk.demo.intro}</p>
      {items.length === 0 ? (
        <p>
          {kk.demo.empty} <Link href="/register">{kk.demo.signup}</Link>
        </p>
      ) : (
        <DemoRunner items={items} />
      )}
    </>
  );
}
