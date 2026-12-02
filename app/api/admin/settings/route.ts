import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db/mongoose";
import { requireAuth } from "@/lib/auth/session";
import { SystemSettingModel } from "@/models/SystemSetting";
import { systemSettingsSchema } from "@/validators/rti";
import { sanitizeMongoInput } from "@/lib/security/sanitize";
import { logAuditEvent } from "@/services/audit.service";

export async function GET() {
  const { user, errorResponse } = await requireAuth(["admin"]);
  if (!user) return errorResponse!;

  try {
    await connectToDatabase();
    const settings = await SystemSettingModel.findOneAndUpdate(
      { key: "global" },
      { $setOnInsert: { key: "global" } },
      { upsert: true, new: true }
    ).lean();

    return NextResponse.json({ settings });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to load settings";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const { user, errorResponse } = await requireAuth(["admin"]);
  if (!user) return errorResponse!;

  try {
    const rawBody = await request.json();
    const parsed = systemSettingsSchema.safeParse(sanitizeMongoInput(rawBody));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid settings payload" },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const updated = await SystemSettingModel.findOneAndUpdate(
      { key: "global" },
      {
        ...parsed.data,
        updatedBy: new mongoose.Types.ObjectId(user.userId),
      },
      { upsert: true, new: true }
    ).lean();

    await logAuditEvent({
      userId: user.userId,
      action: "SYSTEM_SETTINGS_UPDATED",
      resource: "systemSettings",
      resourceId: "global",
      metadata: parsed.data,
    });

    return NextResponse.json({ settings: updated });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to update settings";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
