import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { v2 as cloudinary } from "cloudinary";
import { env } from "../env";
import { HttpError, badRequest } from "./http";

/** Vercel rejects request bodies over 4.5 MB, so stay under that everywhere. */
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

export const LOCAL_UPLOAD_DIR =
  env.UPLOAD_DIR ?? fileURLToPath(new URL("../../uploads", import.meta.url));

/** Public URL prefix for locally stored files (served by app.ts). */
export const LOCAL_UPLOAD_ROUTE = "/api/uploads";

const IMAGE_SIGNATURES: { ext: string; test: (b: Uint8Array) => boolean }[] = [
  { ext: "png", test: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  { ext: "jpg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: "gif", test: (b) => b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 },
  {
    ext: "webp",
    test: (b) =>
      b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
      b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50,
  },
];

export interface StoredImage {
  url: string;
  /** Opaque handle for deleteImage. */
  key: string;
}

/**
 * Check the bytes, not the client-supplied MIME type: a renamed script must
 * not end up served from our domain.
 */
async function readImage(file: unknown) {
  if (!(file instanceof File) || file.size === 0) throw badRequest("Thumbnail image is required");
  if (file.size > MAX_IMAGE_BYTES) throw new HttpError(413, "Image must be 4 MB or smaller");

  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = IMAGE_SIGNATURES.find((signature) => signature.test(bytes));
  if (!kind) throw new HttpError(415, "Only PNG, JPG, GIF or WebP images are allowed");

  return { bytes, ext: kind.ext };
}

if (env.CLOUDINARY_URL) {
  // The SDK reads CLOUDINARY_URL itself; this just forces HTTPS URLs.
  cloudinary.config({ secure: true });
}

export async function storeImage(file: unknown, folder: string): Promise<StoredImage> {
  const { bytes, ext } = await readImage(file);

  if (env.CLOUDINARY_URL) {
    const uploaded = await new Promise<{ secure_url: string; public_id: string }>(
      (resolve, reject) => {
        cloudinary.uploader
          .upload_stream({ folder: `classora/${folder}`, resource_type: "image" }, (error, result) =>
            error || !result ? reject(error ?? new Error("Upload failed")) : resolve(result),
          )
          .end(Buffer.from(bytes));
      },
    );
    return { url: uploaded.secure_url, key: `cloudinary:${uploaded.public_id}` };
  }

  if (env.VERCEL) {
    throw new HttpError(500, "Image uploads need CLOUDINARY_URL to be set on Vercel");
  }

  const fileName = `${randomUUID()}.${ext}`;
  const directory = path.join(LOCAL_UPLOAD_DIR, folder);
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, fileName), bytes);

  return {
    url: `${LOCAL_UPLOAD_ROUTE}/${folder}/${fileName}`,
    key: `local:${folder}/${fileName}`,
  };
}

/** Best effort: used to clean up after a failed insert. */
export async function deleteImage(key: string) {
  try {
    if (key.startsWith("cloudinary:")) {
      await cloudinary.uploader.destroy(key.slice("cloudinary:".length));
    } else if (key.startsWith("local:")) {
      await unlink(path.join(LOCAL_UPLOAD_DIR, key.slice("local:".length)));
    }
  } catch (error) {
    console.error("deleteImage failed:", error);
  }
}
