import Link from "next/link";
import { notFound } from "next/navigation";
import { PreviewAnswer } from "@/components/admin/PreviewAnswer";
import { VersionSwitches } from "@/components/admin/VersionSwitches";
import { ItemBody, type ItemBodyData, type OptionData } from "@/components/ItemBody";
import { kk } from "@/i18n/kk";
import { getVersionForPreview } from "@/modules/content/admin";

export const dynamic = "force-dynamic";

const t = kk.admin;

/** Preview of a version as the student sees it, with keys and explanations (FR-14). */
export default async function AdminVersionPreview({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ imported?: string }>;
}) {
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
            {version.title} · {t.previewTitle}
          </h1>
          <p className="muted" style={{ margin: 0 }}>
            <span className={`badge ${version.status === "draft" ? "badge-gray" : ""}`}>{version.status === "published" ? t.published : t.draft}</span>{" "}
            <span className={`badge ${version.access === "premium" ? "badge-amber" : ""}`}>{version.access === "free" ? t.free : t.premium}</span>{" "}
            {version.items.length} {kk.catalogue.items} · {version.timeLimitMin} {kk.catalogue.minutes} · {kk.catalogue.maxScore}: {max}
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
              {kk.test.item} {item.position} · {item.maxPoints} {kk.test.points}
            </strong>
            <ItemBody body={item.body as ItemBodyData} />
            <PreviewAnswer type={item.type} body={item.body as ItemBodyData} options={item.options as OptionData[]} correct={key} />
            <div className="answer-grid">
              <span className="muted">{t.explanation}</span>
              <span>{item.explanation}</span>
              <span className="muted">{t.topic}</span>
              <span>{item.topics.map((x) => x.topic.nameKk).join(", ")}</span>
            </div>
          </article>
        );
      })}
    </>
  );
}
