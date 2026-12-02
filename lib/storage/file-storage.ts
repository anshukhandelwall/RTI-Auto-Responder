import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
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
 * Validates and persists an uploaded file using the configured storage adapter.
 * Local development adapter stores files outside `public/` so they are never
 * accessible via unauthenticated static URLs.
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

  const originalName = path.basename(file.name).replace(/[^a-zA-Z0-9._-]/g, "_");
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

  if (env.storageAdapter !== "local") {
    throw new Error(
      `Storage adapter "${env.storageAdapter}" requires cloud credentials. Set STORAGE_ADAPTER=local for local development or configure an S3/GCS adapter.`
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

export async function readStoredDocument(storageKey: string): Promise<Buffer> {
  const safeKey = path.basename(storageKey);
  const uploadRoot = path.resolve(process.cwd(), env.localUploadDir);
  const targetPath = path.join(uploadRoot, safeKey);
  return fs.readFile(targetPath);
}
