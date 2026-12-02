import mongoose, { Schema, Document, Model } from "mongoose";

export interface IRtiResponse extends Document {
  _id: mongoose.Types.ObjectId;
  applicationId: mongoose.Types.ObjectId;
  draftId?: mongoose.Types.ObjectId | null;
  responseContent: string;
  officerId: mongoose.Types.ObjectId;
  approvedAt: Date;
  sentAt: Date;
  attachments: {
    id: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    storageKey: string;
  }[];
  createdAt: Date;
}

const RtiResponseSchema = new Schema<IRtiResponse>(
  {
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: "RtiApplication",
      required: true,
      unique: true,
    },
    draftId: {
      type: Schema.Types.ObjectId,
      ref: "AiDraft",
      default: null,
    },
    responseContent: {
      type: String,
      required: true,
    },
    officerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    approvedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    sentAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    attachments: {
      type: [
        {
          id: String,
          originalName: String,
          mimeType: String,
          sizeBytes: Number,
          storageKey: String,
        },
      ],
      default: [],
    },
  },
  {
    collection: "rtiResponses",
    timestamps: { createdAt: true, updatedAt: false },
  }
);

RtiResponseSchema.index({ officerId: 1, sentAt: -1 });

export const RtiResponseModel: Model<IRtiResponse> =
  mongoose.models.RtiResponse ||
  mongoose.model<IRtiResponse>("RtiResponse", RtiResponseSchema);
