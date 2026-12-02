import mongoose, { Schema, Document, Model } from "mongoose";
import { RTI_STATUSES, RtiStatus } from "@/types/rti";

export interface IUploadedDocument {
  id: string;
  originalName: string;
  storedName: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
  uploadedAt: Date;
}

export interface IAiClassification {
  category: string;
  keywords: string[];
  recommendedDepartmentId?: mongoose.Types.ObjectId | null;
  recommendedDepartmentName: string;
  confidenceScore: number;
  reasoning: string;
  analyzedAt: Date;
}

export interface IStatusHistoryEntry {
  status: RtiStatus;
  changedBy: mongoose.Types.ObjectId;
  changedByRole: string;
  remarks?: string;
  timestamp: Date;
}

export interface IRtiApplication extends Document {
  _id: mongoose.Types.ObjectId;
  applicationNumber: string;
  citizenId: mongoose.Types.ObjectId;
  applicantName: string;
  applicantEmail: string;
  applicantMobile: string;
  applicantAddress: string;
  subject: string;
  description: string;
  category: string;
  departmentId?: mongoose.Types.ObjectId | null;
  assignedOfficerId?: mongoose.Types.ObjectId | null;
  status: RtiStatus;
  documents: IUploadedDocument[];
  aiClassification?: IAiClassification | null;
  statusHistory: IStatusHistoryEntry[];
  additionalInfoRequest?: string;
  submittedAt: Date;
  updatedAt: Date;
}

const UploadedDocumentSchema = new Schema<IUploadedDocument>(
  {
    id: { type: String, required: true },
    originalName: { type: String, required: true },
    storedName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    storageKey: { type: String, required: true },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const AiClassificationSchema = new Schema<IAiClassification>(
  {
    category: { type: String, required: true },
    keywords: { type: [String], default: [] },
    recommendedDepartmentId: {
      type: Schema.Types.ObjectId,
      ref: "Department",
      default: null,
    },
    recommendedDepartmentName: { type: String, required: true },
    confidenceScore: { type: Number, min: 0, max: 1, required: true },
    reasoning: { type: String, required: true },
    analyzedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const StatusHistorySchema = new Schema<IStatusHistoryEntry>(
  {
    status: { type: String, enum: RTI_STATUSES, required: true },
    changedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    changedByRole: { type: String, required: true },
    remarks: { type: String, default: "" },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const RtiApplicationSchema = new Schema<IRtiApplication>(
  {
    applicationNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    citizenId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    applicantName: { type: String, required: true, trim: true },
    applicantEmail: { type: String, required: true, trim: true },
    applicantMobile: { type: String, required: true, trim: true },
    applicantAddress: { type: String, required: true, trim: true },
    subject: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 250,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 20,
      maxlength: 5000,
    },
    category: {
      type: String,
      required: true,
      trim: true,
    },
    departmentId: {
      type: Schema.Types.ObjectId,
      ref: "Department",
      default: null,
    },
    assignedOfficerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    status: {
      type: String,
      enum: RTI_STATUSES,
      default: "Submitted",
      required: true,
    },
    documents: {
      type: [UploadedDocumentSchema],
      default: [],
    },
    aiClassification: {
      type: AiClassificationSchema,
      default: null,
    },
    statusHistory: {
      type: [StatusHistorySchema],
      default: [],
    },
    additionalInfoRequest: {
      type: String,
      default: "",
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    collection: "rtiApplications",
    timestamps: { createdAt: false, updatedAt: "updatedAt" },
  }
);

RtiApplicationSchema.index({ citizenId: 1, submittedAt: -1 });
RtiApplicationSchema.index({ departmentId: 1, status: 1, submittedAt: -1 });
RtiApplicationSchema.index({ assignedOfficerId: 1, status: 1 });
RtiApplicationSchema.index({ status: 1, submittedAt: -1 });
RtiApplicationSchema.index({ subject: "text", description: "text" });

export const RtiApplicationModel: Model<IRtiApplication> =
  mongoose.models.RtiApplication ||
  mongoose.model<IRtiApplication>("RtiApplication", RtiApplicationSchema);
