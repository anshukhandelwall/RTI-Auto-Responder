import mongoose from "mongoose";
import { AuditLogModel } from "@/models/AuditLog";

export async function logAuditEvent(params: {
  userId?: string | null;
  action: string;
  resource: string;
  resourceId?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await AuditLogModel.create({
      userId:
        params.userId && mongoose.Types.ObjectId.isValid(params.userId)
          ? new mongoose.Types.ObjectId(params.userId)
          : null,
      action: params.action,
      resource: params.resource,
      resourceId: params.resourceId || "",
      timestamp: new Date(),
      metadata: params.metadata || {},
    });
  } catch (err) {
    console.error("Failed to write audit log:", err);
  }
}
