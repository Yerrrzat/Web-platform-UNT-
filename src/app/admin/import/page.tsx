import { ImportForm } from "@/components/admin/ImportForm";
import { kk } from "@/i18n/kk";

/** JSON import of a test version (FR-14). */
export default function AdminImportPage() {
  return (
    <div className="card form-card form-card-wide">
      <h1 style={{ marginTop: 0 }}>{kk.admin.importTitle}</h1>
      <p className="muted">{kk.admin.importHint}</p>
      <ImportForm />
    </div>
  );
}
