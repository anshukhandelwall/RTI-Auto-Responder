import mongoose, { Schema, Document, Model } from "mongoose";

export interface IHistoricalReference {
  applicationId: mongoose.Types.ObjectId;
  applicationNumber: string;
  subject: string;
  similarityScore: number;
  snippet: string;
}

export interface IAiDraft extends Document {
  _id: mongoose.Types.ObjectId;
  applicationId: mongoose.Types.ObjectId;
  generatedContent: string;
  editedContent?: string;
  missingInformation: string[];
  historicalReferences: IHistoricalReference[];
  generatedBy: mongoose.Types.ObjectId;
  approvedBy?: mongoose.Types.ObjectId | null;
  approvalStatus: "pending" | "approved" | "rejected";
  rejectionReason?: string;
  modelUsed: string;
  createdAt: Date;
  updatedAt: Date;
}

const HistoricalReferenceSchema = new Schema<IHistoricalReference>(
  {
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: "RtiApplication",
      required: true,
    },
    applicationNumber: { type: String, required: true },
    subject: { type: String, required: true },
    similarityScore: { type: Number, required: true },
    snippet: { type: String, required: true },
  },
  { _id: false }
);

const AiDraftSchema = new Schema<IAiDraft>(
  {
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: "RtiApplication",
      required: true,
    },
    generatedContent: {
      type: String,
      required: true,
    },
    editedContent: {
      type: String,
      default: "",
    },
    missingInformation: {
      type: [String],
      default: [],
    },
    historicalReferences: {
      type: [HistoricalReferenceSchema],
      default: [],
    },
    generatedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    approvedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    approvalStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      required: true,
    },
    rejectionReason: {
      type: String,
      default: "",
    },
    modelUsed: {
      type: String,
      default: "gemini-3.5-flash-lite",
    },
  },
  {
    collection: "aiDrafts",
    timestamps: true,
  }
);

AiDraftSchema.index({ applicationId: 1, createdAt: -1 });
AiDraftSchema.index({ approvalStatus: 1 });

export const AiDraftModel: Model<IAiDraft> =
  mongoose.models.AiDraft || mongoose.model<IAiDraft>("AiDraft", AiDraftSchema);
