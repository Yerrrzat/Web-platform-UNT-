import path from "node:path";

/** Folder with the images of the test content. MEDIA_DIR can point to a persistent volume on the server. */
export function mediaDir() {
  return process.env.MEDIA_DIR || path.join(process.cwd(), "content", "media");
}
