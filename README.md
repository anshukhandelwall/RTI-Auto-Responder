# AI-Powered RTI Auto-Responder for Government Departments

A production-quality full-stack Next.js (App Router + TypeScript), MongoDB Atlas, and Google Gemini AI platform for managing Right to Information (RTI Act, 2005) applications across Citizens, Government Public Information Officers (PIOs), and Super Administrators.

---

## Architecture & Key Features

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Recharts.
- **Backend:** Next.js Route Handlers (`app/api/**`), Zod validation, sliding-window rate limiting, NoSQL injection sanitization, Next.js `proxy.ts` RBAC route protection.
- **Database:** MongoDB Atlas (`rti_auto_responder`) via Mongoose with 9 collections (`users`, `departments`, `rtiApplications`, `rtiResponses`, `aiDrafts`, `notifications`, `auditLogs`, `documentEmbeddings`, `systemSettings`), unique & compound indexes.
- **AI & Semantic Search (Google Gemini):**
  - Automatic RTI categorization, keyword extraction, department recommendation, confidence score, and reasoning (`gemini-2.5-flash`).
  - Vector embeddings (`text-embedding-004`) stored in `documentEmbeddings`.
  - **MongoDB Atlas Vector Search** (`$vectorSearch`) when `MONGODB_VECTOR_SEARCH_ENABLED=true`, with a clearly identified **cosine similarity fallback** over MongoDB-stored embeddings when Atlas Vector Search is not enabled.
  - AI Draft Generation with explicit `missingInformation` flags, mandatory disclaimer, prompt-injection delimiters, and **100% human-in-the-loop officer approval**.
- **File Upload Security:** Supports PDF, JPG, JPEG, PNG (max 5 MB), validated by extension, MIME type, and magic-byte file signature. Stored outside `public/` via local adapter (`STORAGE_ADAPTER=local`) and served only through authenticated RBAC-checked `/api/files/[applicationId]/[fileId]`.

---

## 1. Environment Setup

Copy `.env.example` to `.env.local` (already created) and configure your credentials:

```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/?retryWrites=true&w=majority
MONGODB_DB_NAME=rti_auto_responder
GEMINI_API_KEY=<your-google-ai-studio-gemini-api-key>
JWT_SECRET=<64-char-random-hex-secret>
```

### Obtaining MongoDB Atlas Connection String
1. Sign in to [MongoDB Atlas](https://cloud.mongodb.com/).
2. Create or select a cluster, then go to **Database Access** (create a DB user) and **Network Access** (allow your IP or `0.0.0.0/0` for cloud deployments).
3. Click **Connect -> Drivers -> Node.js** and copy the `mongodb+srv://...` connection string into `MONGODB_URI` in `.env.local`.

### Optional: Enabling MongoDB Atlas Vector Search
1. In Atlas, open your `rti_auto_responder` database -> `documentEmbeddings` collection -> **Atlas Search -> Create Search Index -> JSON Editor**.
2. Paste the configuration from `lib/db/vector-index.json` (index name: `rti_vector_index`, 768 dimensions, cosine similarity).
3. Set `MONGODB_VECTOR_SEARCH_ENABLED=true` in `.env.local`.
4. If left `false`, the system automatically uses `cosine_similarity_fallback` over MongoDB-stored embeddings.

---

## 2. Database Initialization & Seeding

Run the following commands after configuring `MONGODB_URI` in `.env.local`:

```bash
# 1. Ping MongoDB Atlas, create all collections, sync indexes, and verify CRUD
npm run db:init

# 2. Seed 10 Indian government departments, Super Admin, 4 Officers, 5 Citizens, and sample RTIs
npm run db:seed
```

### Development Demo Accounts (from `.env.local` / `.env.example`)
- **Super Admin:** `admin@govrti.gov.in` / `SEED_ADMIN_PASSWORD` (default dev: `ChangeMeAdmin@2026`)
- **Officers:** `officer.pwd@govrti.gov.in`, `officer.health@govrti.gov.in`, `officer.edu@govrti.gov.in`, `officer.municipal@govrti.gov.in` / `SEED_OFFICER_PASSWORD` (default dev: `ChangeMeOfficer@2026`)
- **Citizens:** `aarav.patel@example.in`, `priya.nair@example.in`, etc. / `SEED_CITIZEN_PASSWORD` (default dev: `ChangeMeCitizen@2026`)

> **Important:** Change all `SEED_*_PASSWORD` values and `JWT_SECRET` before deploying to staging or production.

---

## 3. Running Locally

```bash
npm run dev
```

Visit `http://localhost:3000` and check `/api/health` to verify database ping latency and AI configuration status.

---

## 4. Production Deployment (Vercel + GitHub + MongoDB Atlas)

1. **GitHub:** Push your repository (`https://github.com/anshukhandelwall/RTI-Auto-Responder`) without `.env.local` (already gitignored).
2. **Vercel Project:** Import the GitHub repository into Vercel.
3. **Vercel Blob (Private Document Storage):**
   - In your Vercel project dashboard, go to **Storage -> Create Database -> Blob** (select **Private** access).
   - Connect the Blob store to your project; Vercel will automatically set `BLOB_READ_WRITE_TOKEN`.
   - Set `STORAGE_ADAPTER=vercel_blob`.
4. **MongoDB Atlas Network Access:**
   - In MongoDB Atlas **Network Access**, allow `0.0.0.0/0` (or Vercel's static IPs if on Enterprise) so Vercel serverless functions can connect.
5. **Vercel Environment Variables:**
   - Set `MONGODB_URI`, `MONGODB_DB_NAME`, `MONGODB_VECTOR_SEARCH_ENABLED`, `MONGODB_VECTOR_INDEX_NAME`, `GEMINI_API_KEY`, `GEMINI_CHAT_MODEL`, `GEMINI_EMBEDDING_MODEL`, `JWT_SECRET` (64-char random hex), `SESSION_COOKIE_NAME`, `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_APP_URL`, `STORAGE_ADAPTER=vercel_blob`, `BLOB_READ_WRITE_TOKEN`, and `MAX_FILE_SIZE_MB=5`.
6. **Deploy:** Trigger a production deployment on Vercel and verify `/api/health` returns `"status": "healthy"`.
