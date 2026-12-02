import mongoose, { Schema, Document, Model } from "mongoose";

export interface IDocumentEmbedding extends Document {
  _id: mongoose.Types.ObjectId;
  applicationId: mongoose.Types.ObjectId;
  responseId?: mongoose.Types.ObjectId | null;
  content: string;
  embedding: number[];
  departmentId?: mongoose.Types.ObjectId | null;
  createdAt: Date;
}

const DocumentEmbeddingSchema = new Schema<IDocumentEmbedding>(
  {
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: "RtiApplication",
      required: true,
    },
    responseId: {
      type: Schema.Types.ObjectId,
      ref: "RtiResponse",
      default: null,
    },
    content: {
      type: String,
      required: true,
    },
    embedding: {
      type: [Number],
      required: true,
      validate: {
        validator: (arr: number[]) => Array.isArray(arr) && arr.length > 0,
        message: "Embedding vector must be a non-empty array of numbers.",
      },
    },
    departmentId: {
      type: Schema.Types.ObjectId,
      ref: "Department",
      default: null,
    },
  },
  {
    collection: "documentEmbeddings",
    timestamps: { createdAt: true, updatedAt: false },
  }
);

DocumentEmbeddingSchema.index({ applicationId: 1 }, { unique: true });
DocumentEmbeddingSchema.index({ departmentId: 1, createdAt: -1 });

export const DocumentEmbeddingModel: Model<IDocumentEmbedding> =
  mongoose.models.DocumentEmbedding ||
  mongoose.model<IDocumentEmbedding>(
    "DocumentEmbedding",
    DocumentEmbeddingSchema
  );
