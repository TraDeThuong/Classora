import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Context } from "hono";
import { LOCAL_UPLOAD_DIR } from "./storage";

const CONTENT_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
};

/** Serves files saved by storeImage when Cloudinary is not configured. */
export async function serveLocalUpload(c: Context) {
  const relative = c.req.path.replace(/^\/api\/uploads\//, "");
  const filePath = path.resolve(LOCAL_UPLOAD_DIR, relative);
  const contentType = CONTENT_TYPES[path.extname(filePath).toLowerCase()];

  // Stay inside the upload folder and only serve the image types we write.
  if (!filePath.startsWith(LOCAL_UPLOAD_DIR + path.sep) || !contentType) return c.notFound();

  try {
    const file = await readFile(filePath);
    return c.body(file, 200, {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    });
  } catch {
    return c.notFound();
  }
}
