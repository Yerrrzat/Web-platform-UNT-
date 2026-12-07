import { TOPIC_CODES } from "./topics";

/**
 * Checks one test version file (content/versions/NN.json format) before it is imported (FR-14).
 * Pure function: no database, no file system. Error messages are in Kazakh for the admin page.
 */

export type ItemType = "single" | "context" | "matching" | "multiple";

export type VersionItem = {
  position: number;
  type: ItemType;
  body: Record<string, unknown>;
  options: { id: string; text: string; images?: string[] }[];
  answerKey: { correct: unknown };
  explanation: string;
  maxPoints: number;
  topic: string;
  level?: "A" | "B" | "C" | null;
};

export type VersionFile = { number: number; items: VersionItem[] };

/** item = null: an error about the whole file */
export type ValidationError = { item: number | null; message: string };

export type ValidationResult =
  | { ok: true; version: VersionFile; images: string[] }
  | { ok: false; errors: ValidationError[] };

export const ITEM_COUNT = 40;
export const MAX_SCORE = 50;
export const IMAGE_NAME_RE = /^[0-9a-f]{16}\.(png|jpe?g|gif)$/;

/** UNT order: 1–25 single, 26–30 context, 31–35 matching, 36–40 multiple */
export function expectedType(position: number): ItemType {
  if (position <= 25) return "single";
  if (position <= 30) return "context";
  if (position <= 35) return "matching";
  return "multiple";
}

export function expectedMaxPoints(type: ItemType): number {
  return type === "matching" || type === "multiple" ? 2 : 1;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === "string";

/** All image file names an item refers to (body blocks, context, left column, options). */
export function itemImages(item: { body: unknown; options: unknown }): string[] {
  const out: string[] = [];
  const fromBlocks = (blocks: unknown) => {
    if (!Array.isArray(blocks)) return;
    for (const b of blocks) if (isObject(b) && b.type === "image" && isText(b.src)) out.push(b.src);
  };
  const body = isObject(item.body) ? item.body : {};
  fromBlocks(body.blocks);
  if (isObject(body.context)) fromBlocks(body.context.blocks);
  if (Array.isArray(body.left)) {
    for (const l of body.left) if (isObject(l) && Array.isArray(l.images)) out.push(...l.images.filter(isText));
  }
  if (Array.isArray(item.options)) {
    for (const o of item.options) if (isObject(o) && Array.isArray(o.images)) out.push(...o.images.filter(isText));
  }
  return out;
}

function checkItem(raw: unknown, index: number, errors: ValidationError[]) {
  const pos = index + 1;
  const err = (message: string) => errors.push({ item: pos, message });
  if (!isObject(raw)) return err("тапсырма объект болуы керек");

  if (raw.position !== pos) err(`position = ${String(raw.position)}, ал ${pos} болуы керек`);
  const type = expectedType(pos);
  if (raw.type !== type) err(`түрі "${String(raw.type)}", ал "${type}" болуы керек`);
  if (raw.maxPoints !== expectedMaxPoints(type)) err(`maxPoints = ${String(raw.maxPoints)}, ал ${expectedMaxPoints(type)} болуы керек`);

  const body = raw.body;
  if (!isObject(body) || !isText(body.text)) err("body.text (сұрақтың мәтіні) жоқ");
  else if (!body.text.trim() && !Array.isArray(body.blocks) && !isObject(body.context)) err("сұрақтың мәтіні бос");

  if (!isText(raw.explanation) || !raw.explanation.trim()) err("түсіндірме (explanation) жоқ");
  if (!isText(raw.topic) || !TOPIC_CODES.includes(raw.topic)) err(`белгісіз тақырып "${String(raw.topic)}" (рұқсат: ${TOPIC_CODES.join(", ")})`);

  // options
  const wantOptions = type === "multiple" ? 6 : 4;
  const ids: string[] = [];
  if (!Array.isArray(raw.options)) err("options тізімі жоқ");
  else {
    if (raw.options.length !== wantOptions) err(`${wantOptions} жауап нұсқасы болуы керек, бар: ${raw.options.length}`);
    for (const o of raw.options) {
      if (!isObject(o) || !isText(o.id) || !isText(o.text)) {
        err("жауап нұсқасында id және text болуы керек");
        continue;
      }
      if (ids.includes(o.id)) err(`"${o.id}" нұсқасы қайталанады`);
      ids.push(o.id);
      const hasImages = Array.isArray(o.images) && o.images.length > 0;
      if (!o.text.trim() && !hasImages) err(`${o.id} нұсқасы бос`);
    }
  }

  // answer key
  const key = isObject(raw.answerKey) ? raw.answerKey.correct : undefined;
  if (key === undefined) return err("answerKey.correct (дұрыс жауап) жоқ");
  if (type === "single" || type === "context") {
    if (!isText(key) || !ids.includes(key)) err(`дұрыс жауап "${String(key)}" нұсқалардың ішінде жоқ`);
  } else if (type === "multiple") {
    if (!Array.isArray(key) || key.length === 0) err("көп жауапты тапсырмада дұрыс жауаптар тізім болуы керек");
    else {
      for (const k of key) if (!isText(k) || !ids.includes(k)) err(`дұрыс жауап "${String(k)}" нұсқалардың ішінде жоқ`);
      if (new Set(key).size !== key.length) err("дұрыс жауаптар қайталанады");
    }
  } else {
    const left = isObject(body) && Array.isArray(body.left) ? body.left : [];
    const leftIds = left.filter(isObject).map((l) => String(l.id));
    if (leftIds.length < 2) err("сәйкестендіруде body.left (сол жақ) кемінде 2 элемент болуы керек");
    if (!isObject(key)) err("сәйкестендірудің дұрыс жауабы {\"1\": \"A\"} түрінде болуы керек");
    else {
      const keyIds = Object.keys(key).sort();
      if (keyIds.join() !== [...leftIds].sort().join()) err(`дұрыс жауаптың кілттері (${keyIds.join(", ")}) сол жақпен (${leftIds.join(", ")}) сәйкес емес`);
      for (const v of Object.values(key)) if (!isText(v) || !ids.includes(v)) err(`дұрыс жауап "${String(v)}" нұсқалардың ішінде жоқ`);
    }
  }

  for (const src of itemImages(raw as { body: unknown; options: unknown })) {
    if (!IMAGE_NAME_RE.test(src)) err(`сурет атауы дұрыс емес: ${src}`);
  }
}

/**
 * Validates a parsed JSON file. `availableImages` = images that exist (already on the server or uploaded now);
 * pass null to skip the image check.
 */
export function validateVersion(data: unknown, availableImages: ReadonlySet<string> | null = null): ValidationResult {
  const errors: ValidationError[] = [];
  if (!isObject(data)) return { ok: false, errors: [{ item: null, message: "Файл JSON объект болуы керек" }] };
  if (!Number.isInteger(data.number) || (data.number as number) < 1 || (data.number as number) > 999) {
    errors.push({ item: null, message: "number — нұсқа нөмірі (1–999) болуы керек" });
  }
  if (!Array.isArray(data.items)) {
    errors.push({ item: null, message: "items тізімі жоқ" });
    return { ok: false, errors };
  }
  if (data.items.length !== ITEM_COUNT) {
    errors.push({ item: null, message: `${ITEM_COUNT} тапсырма болуы керек, бар: ${data.items.length}` });
  }
  data.items.forEach((item, i) => checkItem(item, i, errors));

  const total = data.items.reduce((s: number, i) => s + (isObject(i) && typeof i.maxPoints === "number" ? i.maxPoints : 0), 0);
  if (data.items.length === ITEM_COUNT && total !== MAX_SCORE) {
    errors.push({ item: null, message: `Ең көп балл ${MAX_SCORE} болуы керек, бар: ${total}` });
  }

  const images = [...new Set(data.items.flatMap((i) => (isObject(i) ? itemImages(i as { body: unknown; options: unknown }) : [])))];
  if (availableImages) {
    data.items.forEach((item, i) => {
      if (!isObject(item)) return;
      for (const src of itemImages(item as { body: unknown; options: unknown })) {
        if (IMAGE_NAME_RE.test(src) && !availableImages.has(src)) errors.push({ item: i + 1, message: `сурет жүктелмеген: ${src}` });
      }
    });
  }

  if (errors.length) return { ok: false, errors };
  return { ok: true, version: data as unknown as VersionFile, images };
}
