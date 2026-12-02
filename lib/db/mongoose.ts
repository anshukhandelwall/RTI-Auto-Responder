import mongoose from "mongoose";
import { env } from "@/lib/env";

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
  initialized: boolean;
}

declare global {
  var mongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = globalThis.mongooseCache ?? {
  conn: null,
  promise: null,
  initialized: false,
};

globalThis.mongooseCache = cached;

export async function connectToDatabase(): Promise<typeof mongoose> {
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (
    mongoose.connection.readyState === 0 ||
    mongoose.connection.readyState === 3
  ) {
    cached.conn = null;
    cached.promise = null;
  }

  if (!env.hasMongoConfig()) {
    throw new Error(
      "MONGODB_URI is not configured. Please add your MongoDB Atlas connection string."
    );
  }

  if (!cached.promise) {
    const uri = env.mongodbUri;
    const dbName = env.mongodbDbName;

    cached.promise = mongoose
      .connect(uri, {
        dbName,
        bufferCommands: false,
        maxPoolSize: 5,
        serverSelectionTimeoutMS: 8000,
        socketTimeoutMS: 20000,
      })
      .then((mongooseInstance) => {
        return mongooseInstance;
      })
      .catch((error: unknown) => {
        cached.promise = null;
        cached.conn = null;
        const message =
          error instanceof Error ? error.message : "Unknown MongoDB connection error";
        throw new Error(`Failed to connect to MongoDB Atlas (${dbName}): ${message}`);
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}

export async function pingDatabase(): Promise<{
  ok: boolean;
  dbName: string;
  latencyMs: number;
  error?: string;
}> {
  const start = Date.now();
  try {
    const conn = await connectToDatabase();
    const db = conn.connection.db;
    if (!db) {
      throw new Error("Database handle unavailable after connection.");
    }
    await db.admin().ping();
    return {
      ok: true,
      dbName: env.mongodbDbName,
      latencyMs: Date.now() - start,
    };
  } catch (error: unknown) {
    return {
      ok: false,
      dbName: env.mongodbDbName,
      latencyMs: Date.now() - start,
      error: error instanceof Error ? error.message : "Database ping failed",
    };
  }
}

export async function initializeDatabaseCollections(): Promise<void> {
  if (cached.initialized) return;

  const conn = await connectToDatabase();
  const db = conn.connection.db;
  if (!db) {
    throw new Error("Database handle unavailable during initialization.");
  }

  const requiredCollections = [
    "users",
    "departments",
    "rtiApplications",
    "rtiResponses",
    "aiDrafts",
    "notifications",
    "auditLogs",
    "documentEmbeddings",
    "systemSettings",
  ];

  const existing = await db.listCollections({}, { nameOnly: true }).toArray();
  const existingNames = new Set(existing.map((c) => c.name));

  for (const name of requiredCollections) {
    if (!existingNames.has(name)) {
      await db.createCollection(name).catch(() => {
        // Ignore race condition if another worker created it simultaneously
      });
    }
  }

  cached.initialized = true;
}
