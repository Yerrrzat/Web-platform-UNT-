import Link from "next/link";
import { notFound } from "next/navigation";
import { PreviewAnswer } from "@/components/admin/PreviewAnswer";
import { VersionSwitches } from "@/components/admin/VersionSwitches";
import { ItemBody, type ItemBodyData, type OptionData } from "@/components/ItemBody";
import { getDict, getLocale } from "@/i18n/server";
import { getVersionForPreview } from "@/modules/content/admin";
import { topicName } from "@/modules/content/topics";

export const dynamic = "force-dynamic";

/** Preview of a version as the student sees it, with keys and explanations (FR-14). */
export default async function AdminVersionPreview({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ imported?: string }>;
}) {
  const dict = await getDict();
  const locale = await getLocale();
  const t = dict.admin;
  const { id } = await params;
  const { imported } = await searchParams;
  const version = await getVersionForPreview(id).catch(() => null);
  if (!version) notFound();
  const max = version.items.reduce((s, i) => s + i.maxPoints, 0);

  return (
    <>
      <p>
        <Link href="/admin/versions">{t.back}</Link>
      </p>
      {imported === "new" && <div className="success">{t.imported.new}</div>}
      {imported === "updated" && <div className="success">{t.imported.updated}</div>}
      <div className="runner-top">
        <div>
          <h1 style={{ margin: "0 0 4px" }}>
            {dict.version(version.number)} · {t.previewTitle}
          </h1>
          <p className="muted" style={{ margin: 0 }}>
            <span className={`badge ${version.status === "draft" ? "badge-gray" : ""}`}>{version.status === "published" ? t.published : t.draft}</span>{" "}
            <span className={`badge ${version.access === "premium" ? "badge-amber" : ""}`}>{version.access === "free" ? t.free : t.premium}</span>{" "}
            {version.items.length} {dict.catalogue.items(version.items.length)} · {version.timeLimitMin} {dict.catalogue.minutes} · {dict.catalogue.maxScore}: {max}
          </p>
        </div>
        <VersionSwitches id={version.id} status={version.status} access={version.access} />
      </div>
      <p className="muted">{t.previewHint}</p>

      {version.items.map((item) => {
        const key = (item.answerKey as { correct: string | string[] | Record<string, string> }).correct;
        return (
          <article key={item.id} id={`item-${item.position}`} className="card section" data-testid={`preview-item-${item.position}`}>
            <strong>
              {dict.test.item} {item.position} · {item.maxPoints} {dict.test.points(item.maxPoints)}
            </strong>
            <ItemBody body={item.body as ItemBodyData} />
            <PreviewAnswer type={item.type} body={item.body as ItemBodyData} options={item.options as OptionData[]} correct={key} />
            <div className="answer-grid">
              <span className="muted">{t.explanation}</span>
              <span lang="kk">{item.explanation}</span>
              <span className="muted">{t.topic}</span>
              <span>{item.topics.map((x) => topicName(x.topic, locale)).join(", ")}</span>
            </div>
          </article>
        );
      })}
    </>
  );
}
