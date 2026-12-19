import { ImportForm } from "@/components/admin/ImportForm";
import { getDict } from "@/i18n/server";

export default async function AdminImportPage() {
  const dict = await getDict();
  return (
    <div className="card form-card form-card-wide">
      <h1 style={{ marginTop: 0 }}>{dict.admin.importTitle}</h1>
      <p className="muted">{dict.admin.importHint}</p>
      <ImportForm />
    </div>
  );
}
