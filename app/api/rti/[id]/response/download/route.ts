import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db/mongoose";
import { requireAuth } from "@/lib/auth/session";
import { RtiApplicationModel } from "@/models/RtiApplication";
import { RtiResponseModel } from "@/models/RtiResponse";
import { formatDateTime } from "@/lib/utils";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAuth();
  if (!user) return errorResponse!;

  const { id } = await context.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Invalid application ID" }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const app = await RtiApplicationModel.findById(id)
      .populate("departmentId", "name code contactEmail")
      .lean();

    if (!app) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 });
    }

    if (user.role === "citizen" && String(app.citizenId) !== user.userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (
      user.role === "officer" &&
      (!user.departmentId ||
        String(app.departmentId?._id || app.departmentId) !== user.departmentId)
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const officialResponse = await RtiResponseModel.findOne({
      applicationId: app._id,
    })
      .populate("officerId", "name email")
      .lean();

    if (!officialResponse) {
      return NextResponse.json(
        { error: "Official response not yet available" },
        { status: 404 }
      );
    }

    const dept = app.departmentId as unknown as {
      name?: string;
      code?: string;
      contactEmail?: string;
    } | null;
    const officer = officialResponse.officerId as unknown as {
      name?: string;
      email?: string;
    } | null;

    const documentText = [
      "====================================================================",
      "           GOVERNMENT OF INDIA — RIGHT TO INFORMATION ACT, 2005",
      "                     OFFICIAL RTI RESPONSE LETTER",
      "====================================================================",
      `Application Number : ${app.applicationNumber}`,
      `Department         : ${dept?.name || "N/A"} (${dept?.code || "N/A"})`,
      `Department Email   : ${dept?.contactEmail || "N/A"}`,
      `Applicant Name     : ${app.applicantName}`,
      `Submitted On       : ${formatDateTime(app.submittedAt)}`,
      `Approved & Sent On : ${formatDateTime(officialResponse.sentAt)}`,
      `Approving Officer  : ${officer?.name || "Public Information Officer"}`,
      `Subject            : ${app.subject}`,
      "--------------------------------------------------------------------",
      "",
      officialResponse.responseContent,
      "",
      "--------------------------------------------------------------------",
      "Digitally issued via GovRTI AI Auto-Responder Portal.",
      "====================================================================",
    ].join("\n");

    return new NextResponse(documentText, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename="${app.applicationNumber}-Official-Response.txt"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to download response";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
