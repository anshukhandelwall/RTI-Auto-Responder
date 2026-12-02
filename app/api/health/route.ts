import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { pingDatabase, initializeDatabaseCollections } from "@/lib/db/mongoose";
import { ensureAllIndexes } from "@/models";

export async function GET() {
  const dbPing = await pingDatabase();
  if (dbPing.ok) {
    try {
      await initializeDatabaseCollections();
      await ensureAllIndexes();
    } catch (err) {
      console.error("Database initialization warning:", err);
    }
  }

  return NextResponse.json(
    {
      status: dbPing.ok ? "healthy" : "degraded",
      timestamp: new Date().toISOString(),
      database: dbPing,
      ai: {
        configured: env.hasGeminiConfig(),
        chatModel: env.geminiChatModel,
        embeddingModel: env.geminiEmbeddingModel,
        vectorSearchMode: env.vectorSearchEnabled
          ? "atlas_vector_search"
          : "cosine_similarity_fallback",
      },
      storage: {
        adapter: env.storageAdapter,
        blobConfigured: env.hasBlobConfig(),
      },
    },
    { status: dbPing.ok ? 200 : 503 }
  );
}
