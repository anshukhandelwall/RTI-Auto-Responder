import { z } from "zod";
import { RTI_STATUSES } from "@/types/rti";

export const submitRtiSchema = z.object({
  subject: z
    .string()
    .trim()
    .min(5, "Subject must be at least 5 characters")
    .max(250),
  description: z
    .string()
    .trim()
    .min(20, "Detailed RTI questions must be at least 20 characters")
    .max(5000),
  category: z.string().trim().min(2, "Category is required").max(120),
  applicantName: z.string().trim().min(2).max(120),
  applicantEmail: z.string().trim().email().toLowerCase(),
  applicantMobile: z.string().trim().min(10).max(15),
  applicantAddress: z.string().trim().min(5).max(500),
});

export const assignRtiSchema = z.object({
  departmentId: z.string().trim().min(1, "Department is required"),
  assignedOfficerId: z.string().trim().optional(),
  remarks: z.string().trim().max(500).optional(),
});

export const updateStatusSchema = z.object({
  status: z.enum(RTI_STATUSES),
  remarks: z.string().trim().max(1000).optional(),
  additionalInfoRequest: z.string().trim().max(2000).optional(),
});

export const draftReviewSchema = z.object({
  action: z.enum(["edit", "approve", "reject"]),
  editedContent: z.string().trim().min(20).max(15000).optional(),
  rejectionReason: z.string().trim().max(1000).optional(),
});

export const departmentSchema = z.object({
  name: z.string().trim().min(3).max(150),
  code: z.string().trim().min(2).max(20).toUpperCase(),
  description: z.string().trim().min(10).max(1000),
  categories: z.array(z.string().trim().min(2)).min(1),
  contactEmail: z.string().trim().email().toLowerCase(),
  isActive: z.boolean().optional(),
});

export const officerManageSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(100).optional(),
  mobile: z.string().trim().min(10).max(15),
  departmentId: z.string().trim().min(1, "Department assignment is required"),
  address: z.string().trim().max(500).optional(),
  isActive: z.boolean().optional(),
});

export const systemSettingsSchema = z.object({
  autoAssignHighConfidence: z.boolean(),
  confidenceThreshold: z.number().min(0.5).max(1),
  maxUploadSizeMb: z.number().min(1).max(10),
  aiDraftDisclaimer: z.string().trim().min(10).max(1000),
  slaDays: z.number().int().min(1).max(60),
});
