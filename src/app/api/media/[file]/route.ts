import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { mediaDir } from "@/lib/media";
import { getCurrentUser } from "@/modules/auth/session";
import { IMAGE_NAME_RE as FILE_RE } from "@/modules/content/validate";
const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif" };

/** GET /api/media/:file — image of the test content (for logged-in users only) */
export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { file } = await params;
  const match = FILE_RE.exec(file);
  if (!match) return NextResponse.json({ error: "not_found" }, { status: 404 });
  try {
    const data = await readFile(path.join(mediaDir(), file));
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": TYPES[match[1]],
        // file names are content hashes, so a file never changes
        "Cache-Control": "private, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
}
