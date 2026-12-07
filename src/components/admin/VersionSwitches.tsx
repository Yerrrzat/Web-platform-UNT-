import { kk } from "@/i18n/kk";
import { changeVersionAction } from "@/modules/content/actions";

/** Publish/unpublish and free/premium buttons for one version (FR-15). */
export function VersionSwitches({ id, status, access }: { id: string; status: string; access: string }) {
  const t = kk.admin;
  const button = (field: "status" | "access", to: string, label: string, secondary: boolean) => (
    <form action={changeVersionAction}>
      <input type="hidden" name="versionId" value={id} />
      <input type="hidden" name="field" value={field} />
      <input type="hidden" name="to" value={to} />
      <button className={`btn btn-small ${secondary ? "btn-secondary" : ""}`} type="submit">
        {label}
      </button>
    </form>
  );
  return (
    <div className="row-tight">
      {status === "published"
        ? button("status", "draft", t.unpublish, true)
        : button("status", "published", t.publish, false)}
      {access === "premium" ? button("access", "free", t.makeFree, true) : button("access", "premium", t.makePremium, true)}
    </div>
  );
}
