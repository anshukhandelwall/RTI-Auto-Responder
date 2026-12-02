import mongoose, { Schema, Document, Model } from "mongoose";

export interface ISystemSetting extends Document {
  _id: mongoose.Types.ObjectId;
  key: string;
  autoAssignHighConfidence: boolean;
  confidenceThreshold: number;
  maxUploadSizeMb: number;
  aiDraftDisclaimer: string;
  slaDays: number;
  updatedBy?: mongoose.Types.ObjectId | null;
  updatedAt: Date;
}

const SystemSettingSchema = new Schema<ISystemSetting>(
  {
    key: { type: String, required: true, unique: true, default: "global" },
    autoAssignHighConfidence: { type: Boolean, default: false },
    confidenceThreshold: { type: Number, min: 0.5, max: 1, default: 0.85 },
    maxUploadSizeMb: { type: Number, min: 1, max: 10, default: 5 },
    aiDraftDisclaimer: {
      type: String,
      default:
        "AI-generated draft for internal officer review only. Not an official government response until reviewed, verified, and approved by an authorized Public Information Officer (PIO).",
    },
    slaDays: { type: Number, min: 1, max: 60, default: 30 },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  {
    collection: "systemSettings",
    timestamps: { createdAt: false, updatedAt: true },
  }
);

export const SystemSettingModel: Model<ISystemSetting> =
  mongoose.models.SystemSetting ||
  mongoose.model<ISystemSetting>("SystemSetting", SystemSettingSchema);
