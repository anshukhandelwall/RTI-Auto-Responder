import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db/mongoose";
import { requireAuth } from "@/lib/auth/session";
import { RtiApplicationModel } from "@/models/RtiApplication";
import { searchSimilarRtis } from "@/services/semantic-search.service";
import { logAuditEvent } from "@/services/audit.service";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAuth(["officer", "admin"]);
  if (!user) return errorResponse!;

  const { id } = await context.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Invalid application ID" }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const app = await RtiApplicationModel.findById(id).lean();
    if (!app) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 });
    }

    if (
      user.role === "officer" &&
      (!user.departmentId || String(app.departmentId) !== user.departmentId)
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const queryText = `${app.subject}\n${app.category}\n${app.description}`;
    const result = await searchSimilarRtis({
      queryText,
      excludeApplicationId: String(app._id),
      departmentId: app.departmentId ? String(app.departmentId) : null,
      limit: 5,
    });

    await logAuditEvent({
      userId: user.userId,
      action: "SEMANTIC_SEARCH_EXECUTED",
      resource: "documentEmbeddings",
      resourceId: String(app._id),
      metadata: {
        searchMode: result.searchMode,
        matchCount: result.matches.length,
      },
    });

    return NextResponse.json(result);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Semantic search failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
