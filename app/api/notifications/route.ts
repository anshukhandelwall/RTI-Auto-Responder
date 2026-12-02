import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db/mongoose";
import { requireAuth } from "@/lib/auth/session";
import { NotificationModel } from "@/models/Notification";

export async function GET() {
  const { user, errorResponse } = await requireAuth();
  if (!user) return errorResponse!;

  try {
    await connectToDatabase();
    const userId = new mongoose.Types.ObjectId(user.userId);
    const [notifications, unreadCount] = await Promise.all([
      NotificationModel.find({ userId }).sort({ createdAt: -1 }).limit(30).lean(),
      NotificationModel.countDocuments({ userId, isRead: false }),
    ]);

    return NextResponse.json({
      notifications: notifications.map((n) => ({ ...n, id: String(n._id) })),
      unreadCount,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to load notifications";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const { user, errorResponse } = await requireAuth();
  if (!user) return errorResponse!;

  try {
    const body = (await request.json()) as {
      notificationId?: string;
      markAllRead?: boolean;
    };

    await connectToDatabase();
    const userId = new mongoose.Types.ObjectId(user.userId);

    if (body.markAllRead) {
      await NotificationModel.updateMany(
        { userId, isRead: false },
        { isRead: true }
      );
      return NextResponse.json({ ok: true });
    }

    if (
      body.notificationId &&
      mongoose.Types.ObjectId.isValid(body.notificationId)
    ) {
      await NotificationModel.findOneAndUpdate(
        { _id: body.notificationId, userId },
        { isRead: true }
      );
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to update notifications";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
