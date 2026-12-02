import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db/mongoose";
import { requireAuth } from "@/lib/auth/session";
import { RtiApplicationModel } from "@/models/RtiApplication";
import { readStoredDocument } from "@/lib/storage/file-storage";

export async function GET(
  _request: Request,
  context: { params: Promise<{ applicationId: string; fileId: string }> }
) {
  const { user, errorResponse } = await requireAuth();
  if (!user) return errorResponse!;

  const { applicationId, fileId } = await context.params;
  if (!mongoose.Types.ObjectId.isValid(applicationId)) {
    return NextResponse.json({ error: "Invalid application ID" }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const app = await RtiApplicationModel.findById(applicationId).lean();
    if (!app) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 });
    }

    if (user.role === "citizen" && String(app.citizenId) !== user.userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (
      user.role === "officer" &&
      (!user.departmentId || String(app.departmentId) !== user.departmentId)
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const doc = app.documents.find((d) => d.id === fileId);
    if (!doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    const buffer = await readStoredDocument(doc.storageKey);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": doc.mimeType,
        "Content-Disposition": `attachment; filename="${doc.originalName}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to retrieve document";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
