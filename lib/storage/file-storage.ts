import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { put, get } from "@vercel/blob";
import { env } from "@/lib/env";

const ALLOWED_EXTENSIONS = new Set([".pdf", ".jpg", ".jpeg", ".png"]);
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
]);

function matchesFileSignature(buffer: Buffer, ext: string): boolean {
  if (buffer.length < 4) return false;

  if (ext === ".pdf") {
    // %PDF-
    return (
      buffer.length >= 5 &&
      buffer[0] === 0x25 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x44 &&
      buffer[3] === 0x46 &&
      buffer[4] === 0x2d
    );
  }

  if (ext === ".jpg" || ext === ".jpeg") {
    // FF D8 FF
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  if (ext === ".png") {
    // 89 50 4E 47 0D 0A 1A 0A
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }

  return false;
}

export interface StoredFileResult {
  id: string;
  originalName: string;
  storedName: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
  uploadedAt: Date;
}

/**
 * Validates and persists an uploaded document.
 * - Production / Vercel: stores in Vercel Blob with `access: "private"` (never public).
 * - Local development: stores outside `public/` in `LOCAL_UPLOAD_DIR`.
 */
export async function saveUploadedDocument(
  file: File
): Promise<StoredFileResult> {
  if (!file || typeof file.arrayBuffer !== "function") {
    throw new Error("Invalid file upload payload.");
  }

  const maxBytes = env.maxFileSizeBytes;
  if (file.size <= 0 || file.size > maxBytes) {
    throw new Error(
      `File "${file.name}" exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB limit or is empty.`
    );
  }

  const originalName = path
    .basename(file.name)
    .replace(/[^a-zA-Z0-9._-]/g, "_");
  const ext = path.extname(originalName).toLowerCase();

  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error(
      `Unsupported file extension "${ext}". Allowed: PDF, JPG, JPEG, PNG.`
    );
  }

  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error(
      `Unsupported MIME type "${file.type}". Allowed: application/pdf, image/jpeg, image/png.`
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (!matchesFileSignature(buffer, ext)) {
    throw new Error(
      `File "${file.name}" failed magic-byte signature verification for ${ext}.`
    );
  }

  const id = crypto.randomUUID();
  const storedName = `${id}${ext}`;

  if (env.storageAdapter === "vercel_blob") {
    const token = env.blobReadWriteToken;
    if (!token) {
      throw new Error(
        "BLOB_READ_WRITE_TOKEN is required for Vercel Blob private storage."
      );
    }

    const blobPathname = `rti-documents/${storedName}`;
    const blob = await put(blobPathname, buffer, {
      access: "private",
      contentType: file.type,
      addRandomSuffix: false,
      token,
    });

    return {
      id,
      originalName,
      storedName,
      mimeType: file.type,
      sizeBytes: buffer.length,
      storageKey: blob.pathname,
      uploadedAt: new Date(),
    };
  }

  if (env.isVercel) {
    throw new Error(
      "Local filesystem storage cannot be used on Vercel. Configure STORAGE_ADAPTER=vercel_blob and BLOB_READ_WRITE_TOKEN."
    );
  }

  const uploadRoot = path.resolve(process.cwd(), env.localUploadDir);
  await fs.mkdir(uploadRoot, { recursive: true });
  const targetPath = path.join(uploadRoot, storedName);
  await fs.writeFile(targetPath, buffer);

  return {
    id,
    originalName,
    storedName,
    mimeType: file.type,
    sizeBytes: buffer.length,
    storageKey: storedName,
    uploadedAt: new Date(),
  };
}

/**
 * Reads a stored private document from Vercel Blob (or local dev storage).
 * Access control must be verified by the caller before invoking this function.
 */
export async function readStoredDocument(storageKey: string): Promise<Buffer> {
  const isBlobKey =
    storageKey.startsWith("rti-documents/") || storageKey.startsWith("https://");

  if (isBlobKey || env.storageAdapter === "vercel_blob") {
    const token = env.blobReadWriteToken;
    if (!token) {
      throw new Error(
        "BLOB_READ_WRITE_TOKEN is required to read private documents from Vercel Blob."
      );
    }

    const result = await get(storageKey, {
      access: "private",
      token,
      useCache: false,
    });

    if (!result || !result.stream) {
      throw new Error("Document not found in private cloud storage.");
    }

    const arrayBuffer = await new Response(result.stream).arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  const safeKey = path.basename(storageKey);
  const uploadRoot = path.resolve(process.cwd(), env.localUploadDir);
  const targetPath = path.join(uploadRoot, safeKey);
  return fs.readFile(targetPath);
}
