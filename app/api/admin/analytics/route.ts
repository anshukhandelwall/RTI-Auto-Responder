import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongoose";
import { requireAuth } from "@/lib/auth/session";
import { UserModel } from "@/models/User";
import { RtiApplicationModel } from "@/models/RtiApplication";
import { AiDraftModel } from "@/models/AiDraft";
import { DepartmentModel } from "@/models/Department";

export async function GET() {
  const { user, errorResponse } = await requireAuth(["admin"]);
  if (!user) return errorResponse!;

  try {
    await connectToDatabase();

    const [
      totalCitizens,
      totalOfficers,
      totalApplications,
      pendingApplications,
      approvedApplications,
      rejectedApplications,
      totalDrafts,
      approvedDrafts,
      departments,
      deptAgg,
      statusAgg,
    ] = await Promise.all([
      UserModel.countDocuments({ role: "citizen" }),
      UserModel.countDocuments({ role: "officer" }),
      RtiApplicationModel.countDocuments(),
      RtiApplicationModel.countDocuments({
        status: {
          $in: [
            "Submitted",
            "Under AI Analysis",
            "Pending Assignment",
            "Assigned",
            "Under Review",
            "Draft Generated",
            "Awaiting Approval",
            "Additional Information Required",
          ],
        },
      }),
      RtiApplicationModel.countDocuments({
        status: { $in: ["Responded", "Closed"] },
      }),
      RtiApplicationModel.countDocuments({ status: "Rejected" }),
      AiDraftModel.countDocuments(),
      AiDraftModel.countDocuments({ approvalStatus: "approved" }),
      DepartmentModel.find().select("name code").lean(),
      RtiApplicationModel.aggregate([
        {
          $group: {
            _id: "$departmentId",
            total: { $sum: 1 },
            responded: {
              $sum: {
                $cond: [{ $in: ["$status", ["Responded", "Closed"]] }, 1, 0],
              },
            },
            pending: {
              $sum: {
                $cond: [
                  { $not: [{ $in: ["$status", ["Responded", "Closed", "Rejected"]] }] },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]),
      RtiApplicationModel.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
    ]);

    const deptMap = new Map(departments.map((d) => [String(d._id), d]));
    const departmentStats = deptAgg.map((row) => {
      const dept = row._id ? deptMap.get(String(row._id)) : null;
      return {
        departmentId: row._id ? String(row._id) : "unassigned",
        name: dept?.name || "Unassigned",
        code: dept?.code || "UNASSIGNED",
        total: row.total,
        responded: row.responded,
        pending: row.pending,
      };
    });

    return NextResponse.json({
      summary: {
        totalCitizens,
        totalOfficers,
        totalApplications,
        pendingApplications,
        approvedApplications,
        rejectedApplications,
        totalDrafts,
        approvedDrafts,
      },
      departmentStats,
      statusBreakdown: statusAgg.map((s) => ({
        status: s._id,
        count: s.count,
      })),
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to load analytics";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
