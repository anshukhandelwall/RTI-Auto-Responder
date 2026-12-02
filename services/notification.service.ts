import mongoose from "mongoose";
import { NotificationModel } from "@/models/Notification";

export async function createNotification(params: {
  userId: string;
  title: string;
  message: string;
  type?: "info" | "success" | "warning" | "action_required";
  relatedApplicationId?: string | null;
}): Promise<void> {
  if (!mongoose.Types.ObjectId.isValid(params.userId)) return;

  await NotificationModel.create({
    userId: new mongoose.Types.ObjectId(params.userId),
    title: params.title,
    message: params.message,
    type: params.type || "info",
    relatedApplicationId:
      params.relatedApplicationId &&
      mongoose.Types.ObjectId.isValid(params.relatedApplicationId)
        ? new mongoose.Types.ObjectId(params.relatedApplicationId)
        : null,
    isRead: false,
  });
}
