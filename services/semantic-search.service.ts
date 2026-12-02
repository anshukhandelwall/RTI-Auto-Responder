import mongoose from "mongoose";
import { env } from "@/lib/env";
import { DocumentEmbeddingModel } from "@/models/DocumentEmbedding";
import { RtiApplicationModel } from "@/models/RtiApplication";
import { generateEmbedding } from "@/services/gemini.service";

export interface SemanticSearchMatch {
  applicationId: string;
  applicationNumber: string;
  subject: string;
  similarityScore: number;
  snippet: string;
  searchMode: "atlas_vector_search" | "cosine_similarity_fallback";
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export async function upsertApplicationEmbedding(params: {
  applicationId: string;
  responseId?: string | null;
  departmentId?: string | null;
  content: string;
}): Promise<void> {
  const vector = await generateEmbedding(params.content);
  const appObjectId = new mongoose.Types.ObjectId(params.applicationId);

  await DocumentEmbeddingModel.findOneAndUpdate(
    { applicationId: appObjectId },
    {
      applicationId: appObjectId,
      responseId:
        params.responseId && mongoose.Types.ObjectId.isValid(params.responseId)
          ? new mongoose.Types.ObjectId(params.responseId)
          : null,
      departmentId:
        params.departmentId &&
        mongoose.Types.ObjectId.isValid(params.departmentId)
          ? new mongoose.Types.ObjectId(params.departmentId)
          : null,
      content: params.content.slice(0, 8000),
      embedding: vector,
    },
    { upsert: true, new: true }
  );
}

export async function searchSimilarRtis(params: {
  queryText: string;
  excludeApplicationId?: string;
  departmentId?: string | null;
  limit?: number;
}): Promise<{
  searchMode: "atlas_vector_search" | "cosine_similarity_fallback";
  matches: SemanticSearchMatch[];
}> {
  const limit = params.limit ?? 5;
  const queryVector = await generateEmbedding(params.queryText);
  const excludeId =
    params.excludeApplicationId &&
    mongoose.Types.ObjectId.isValid(params.excludeApplicationId)
      ? new mongoose.Types.ObjectId(params.excludeApplicationId)
      : null;

  if (env.vectorSearchEnabled) {
    try {
      const pipeline: mongoose.PipelineStage[] = [
        {
          $vectorSearch: {
            index: env.vectorIndexName,
            path: "embedding",
            queryVector,
            numCandidates: 50,
            limit: limit + 3,
          },
        } as unknown as mongoose.PipelineStage,
        {
          $addFields: {
            score: { $meta: "vectorSearchScore" },
          },
        },
      ];

      if (excludeId) {
        pipeline.push({
          $match: { applicationId: { $ne: excludeId } },
        });
      }

      pipeline.push({ $limit: limit });

      const vectorResults = await DocumentEmbeddingModel.aggregate(pipeline);
      const appIds = vectorResults.map((r) => r.applicationId);
      const apps = await RtiApplicationModel.find({ _id: { $in: appIds } })
        .select("applicationNumber subject")
        .lean();
      const appMap = new Map(apps.map((a) => [String(a._id), a]));

      const matches: SemanticSearchMatch[] = vectorResults.map((r) => {
        const app = appMap.get(String(r.applicationId));
        return {
          applicationId: String(r.applicationId),
          applicationNumber: app?.applicationNumber || "HISTORICAL-RTI",
          subject: app?.subject || "Historical RTI Record",
          similarityScore: Number(r.score ?? 0),
          snippet: String(r.content || "").slice(0, 320),
          searchMode: "atlas_vector_search",
        };
      });

      return { searchMode: "atlas_vector_search", matches };
    } catch (err) {
      console.warn(
        "Atlas Vector Search failed, falling back to MongoDB cosine similarity:",
        err
      );
    }
  }

  // Clearly identified fallback: MongoDB-stored embeddings + in-process cosine similarity
  const filter: Record<string, unknown> = {};
  if (excludeId) {
    filter.applicationId = { $ne: excludeId };
  }
  if (
    params.departmentId &&
    mongoose.Types.ObjectId.isValid(params.departmentId)
  ) {
    filter.departmentId = new mongoose.Types.ObjectId(params.departmentId);
  }

  let docs = await DocumentEmbeddingModel.find(filter)
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();

  if (docs.length === 0 && filter.departmentId) {
    // Broaden search across all departments if department has no prior embeddings
    delete filter.departmentId;
    docs = await DocumentEmbeddingModel.find(filter)
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
  }

  const scored = docs
    .map((doc) => ({
      doc,
      score: cosineSimilarity(queryVector, doc.embedding),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  const appIds = scored.map((s) => s.doc.applicationId);
  const apps = await RtiApplicationModel.find({ _id: { $in: appIds } })
    .select("applicationNumber subject")
    .lean();
  const appMap = new Map(apps.map((a) => [String(a._id), a]));

  const matches: SemanticSearchMatch[] = scored.map(({ doc, score }) => {
    const app = appMap.get(String(doc.applicationId));
    return {
      applicationId: String(doc.applicationId),
      applicationNumber: app?.applicationNumber || "HISTORICAL-RTI",
      subject: app?.subject || "Historical RTI Record",
      similarityScore: Math.max(0, Math.min(1, score)),
      snippet: String(doc.content || "").slice(0, 320),
      searchMode: "cosine_similarity_fallback",
    };
  });

  return { searchMode: "cosine_similarity_fallback", matches };
}
