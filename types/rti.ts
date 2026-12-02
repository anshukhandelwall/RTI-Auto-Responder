export const USER_ROLES = ["citizen", "officer", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const RTI_STATUSES = [
  "Submitted",
  "Under AI Analysis",
  "Pending Assignment",
  "Assigned",
  "Under Review",
  "Draft Generated",
  "Awaiting Approval",
  "Additional Information Required",
  "Responded",
  "Rejected",
  "Closed",
] as const;

export type RtiStatus = (typeof RTI_STATUSES)[number];

export const RTI_CATEGORIES = [
  "Infrastructure & Public Works",
  "Education & Scholarships",
  "Healthcare & Sanitation",
  "Land, Revenue & Property",
  "Law, Order & Policing",
  "Transport & Licensing",
  "Electricity & Power Supply",
  "Municipal & Civic Services",
  "Rural Development & Welfare",
  "Food, Ration & Civil Supplies",
  "General Administration",
] as const;

export type RtiCategory = (typeof RTI_CATEGORIES)[number];

export const ALLOWED_STATUS_TRANSITIONS: Record<RtiStatus, RtiStatus[]> = {
  Submitted: ["Under AI Analysis", "Pending Assignment", "Assigned", "Rejected"],
  "Under AI Analysis": ["Pending Assignment", "Assigned", "Rejected"],
  "Pending Assignment": ["Assigned", "Rejected"],
  Assigned: ["Under Review", "Additional Information Required", "Rejected"],
  "Under Review": [
    "Draft Generated",
    "Additional Information Required",
    "Rejected",
  ],
  "Draft Generated": [
    "Awaiting Approval",
    "Under Review",
    "Additional Information Required",
    "Rejected",
  ],
  "Awaiting Approval": ["Responded", "Under Review", "Rejected"],
  "Additional Information Required": [
    "Under Review",
    "Assigned",
    "Rejected",
    "Closed",
  ],
  Responded: ["Closed"],
  Rejected: ["Closed"],
  Closed: [],
};

export function isValidStatusTransition(from: RtiStatus, to: RtiStatus): boolean {
  if (from === to) return true;
  return ALLOWED_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}

export interface SessionUser {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  departmentId?: string;
}
