export function getRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(
      `Missing required environment variable: ${name}. Please configure it in your environment.`
    );
  }
  return value;
}

export function getOptionalEnv(name: string, fallback: string): string {
  const value = process.env[name]?.trim();
  return value || fallback;
}

export const env = {
  get isProduction(): boolean {
    return process.env.NODE_ENV === "production";
  },
  get isVercel(): boolean {
    return process.env.VERCEL === "1" || Boolean(process.env.VERCEL_ENV);
  },
  get mongodbUri(): string {
    return getRequiredEnv("MONGODB_URI");
  },
  get mongodbDbName(): string {
    return getOptionalEnv("MONGODB_DB_NAME", "rti_auto_responder");
  },
  get vectorSearchEnabled(): boolean {
    return getOptionalEnv("MONGODB_VECTOR_SEARCH_ENABLED", "false") === "true";
  },
  get vectorIndexName(): string {
    return getOptionalEnv("MONGODB_VECTOR_INDEX_NAME", "rti_vector_index");
  },
  get geminiApiKey(): string {
    return getRequiredEnv("GEMINI_API_KEY");
  },
  get geminiChatModel(): string {
    return getOptionalEnv("GEMINI_CHAT_MODEL", "gemini-3.5-flash-lite");
  },
  get geminiEmbeddingModel(): string {
    return getOptionalEnv("GEMINI_EMBEDDING_MODEL", "gemini-embedding-001");
  },
  get jwtSecret(): string {
    const secret = process.env.JWT_SECRET?.trim();
    if (secret) {
      if (this.isProduction && secret.length < 32) {
        throw new Error(
          "JWT_SECRET must be at least 32 characters in production."
        );
      }
      return secret;
    }
    if (this.isProduction) {
      throw new Error(
        "Missing required environment variable: JWT_SECRET in production."
      );
    }
    return "dev-fallback-secret-do-not-use-in-production-32chars";
  },
  get sessionCookieName(): string {
    return getOptionalEnv("SESSION_COOKIE_NAME", "rti_session");
  },
  get blobReadWriteToken(): string {
    return process.env.BLOB_READ_WRITE_TOKEN?.trim() || "";
  },
  get storageAdapter(): "vercel_blob" | "local" {
    const configured = process.env.STORAGE_ADAPTER?.trim().toLowerCase();
    if (configured === "vercel_blob") return "vercel_blob";
    if (configured === "local") return "local";
    if (this.blobReadWriteToken || this.isVercel) return "vercel_blob";
    return "local";
  },
  get localUploadDir(): string {
    return getOptionalEnv("LOCAL_UPLOAD_DIR", "./storage/uploads");
  },
  get maxFileSizeBytes(): number {
    const mb = Number(getOptionalEnv("MAX_FILE_SIZE_MB", "5"));
    return (Number.isFinite(mb) && mb > 0 ? mb : 5) * 1024 * 1024;
  },
  hasMongoConfig(): boolean {
    return Boolean(process.env.MONGODB_URI?.trim());
  },
  hasGeminiConfig(): boolean {
    return Boolean(process.env.GEMINI_API_KEY?.trim());
  },
  hasBlobConfig(): boolean {
    return Boolean(this.blobReadWriteToken);
  },
};
