import { getDict } from "@/i18n/server";

/** Tells a reader of another interface language that the questions are in Kazakh. Empty in Kazakh. */
export async function ContentNote() {
  const { contentNote } = await getDict();
  return contentNote ? <p className="notice content-note">{contentNote}</p> : null;
}
