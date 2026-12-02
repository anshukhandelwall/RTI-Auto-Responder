import fs from "fs";
import path from "path";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

import {
  connectToDatabase,
  initializeDatabaseCollections,
} from "../lib/db/mongoose";
import {
  ensureAllIndexes,
  DepartmentModel,
  UserModel,
  RtiApplicationModel,
  AiDraftModel,
  RtiResponseModel,
  NotificationModel,
  AuditLogModel,
  SystemSettingModel,
} from "../models";
import { hashPassword } from "../lib/auth/password";
import { env } from "../lib/env";
import { upsertApplicationEmbedding } from "../services/semantic-search.service";

const DEPARTMENTS = [
  {
    name: "Public Works Department",
    code: "PWD",
    description:
      "Responsible for construction and maintenance of government roads, bridges, public buildings, and civic infrastructure.",
    categories: ["Infrastructure & Public Works"],
    contactEmail: "pio.pwd@govrti.gov.in",
  },
  {
    name: "Education Department",
    code: "EDU",
    description:
      "Oversees government schools, higher education grants, scholarships, teacher recruitment, and midday meal programs.",
    categories: ["Education & Scholarships"],
    contactEmail: "pio.edu@govrti.gov.in",
  },
  {
    name: "Health Department",
    code: "HLTH",
    description:
      "Manages public hospitals, primary health centers, medicine procurement, vaccination drives, and public sanitation.",
    categories: ["Healthcare & Sanitation"],
    contactEmail: "pio.health@govrti.gov.in",
  },
  {
    name: "Revenue Department",
    code: "REV",
    description:
      "Handles land records, mutation certificates, property registration, caste/income certificates, and disaster relief.",
    categories: ["Land, Revenue & Property"],
    contactEmail: "pio.revenue@govrti.gov.in",
  },
  {
    name: "Police Department",
    code: "POL",
    description:
      "Responsible for law and order, FIR status, traffic enforcement, police verification, and public safety.",
    categories: ["Law, Order & Policing"],
    contactEmail: "pio.police@govrti.gov.in",
  },
  {
    name: "Transport Department",
    code: "TRN",
    description:
      "Manages Regional Transport Offices (RTO), driving licenses, vehicle registration, public transit permits, and road safety.",
    categories: ["Transport & Licensing"],
    contactEmail: "pio.transport@govrti.gov.in",
  },
  {
    name: "Electricity Department",
    code: "ELEC",
    description:
      "Oversees power distribution, feeder maintenance, electricity billing, new connections, and solar subsidies.",
    categories: ["Electricity & Power Supply"],
    contactEmail: "pio.electricity@govrti.gov.in",
  },
  {
    name: "Municipal Corporation",
    code: "MUNC",
    description:
      "Manages urban water supply, waste management, street lighting, building permits, and property tax.",
    categories: ["Municipal & Civic Services"],
    contactEmail: "pio.municipal@govrti.gov.in",
  },
  {
    name: "Rural Development Department",
    code: "RUR",
    description:
      "Implements MGNREGA, rural housing schemes, panchayat grants, and rural road connectivity.",
    categories: ["Rural Development & Welfare"],
    contactEmail: "pio.rural@govrti.gov.in",
  },
  {
    name: "Food and Civil Supplies Department",
    code: "FCS",
    description:
      "Manages Public Distribution System (PDS), ration cards, fair price shops, and food grain allocation.",
    categories: ["Food, Ration & Civil Supplies"],
    contactEmail: "pio.food@govrti.gov.in",
  },
];

async function main() {
  console.log("Connecting to MongoDB Atlas...");
  await connectToDatabase();
  await initializeDatabaseCollections();
  await ensureAllIndexes();

  // 1. Global Settings
  await SystemSettingModel.findOneAndUpdate(
    { key: "global" },
    { $setOnInsert: { key: "global" } },
    { upsert: true, new: true }
  );

  // 2. Seed 10 Departments
  const deptMap = new Map<string, string>();
  for (const dept of DEPARTMENTS) {
    const doc = await DepartmentModel.findOneAndUpdate(
      { code: dept.code },
      { ...dept, isActive: true },
      { upsert: true, new: true }
    );
    deptMap.set(dept.code, String(doc._id));
  }
  console.log(`Seeded ${deptMap.size} government departments.`);

  // 3. Seed Super Admin
  const adminEmail = process.env.SEED_ADMIN_EMAIL || "admin@govrti.gov.in";
  const adminPass = process.env.SEED_ADMIN_PASSWORD || "ChangeMeAdmin@2026";
  const adminHash = await hashPassword(adminPass);
  const admin = await UserModel.findOneAndUpdate(
    { email: adminEmail.toLowerCase() },
    {
      name: "Super Administrator",
      email: adminEmail.toLowerCase(),
      passwordHash: adminHash,
      mobile: "9800000001",
      role: "admin",
      address: "Central RTI Secretariat, New Delhi",
      isActive: true,
    },
    { upsert: true, new: true }
  );

  // 4. Seed 4 Government Officers
  const officerPass = process.env.SEED_OFFICER_PASSWORD || "ChangeMeOfficer@2026";
  const officerHash = await hashPassword(officerPass);
  const officerSpecs = [
    {
      name: "Rajesh Sharma (PIO - PWD)",
      email: "officer.pwd@govrti.gov.in",
      mobile: "9800000101",
      deptCode: "PWD",
    },
    {
      name: "Dr. Meena Iyer (PIO - Health)",
      email: "officer.health@govrti.gov.in",
      mobile: "9800000102",
      deptCode: "HLTH",
    },
    {
      name: "Vikram Deshmukh (PIO - Education)",
      email: "officer.edu@govrti.gov.in",
      mobile: "9800000103",
      deptCode: "EDU",
    },
    {
      name: "Ananya Verma (PIO - Municipal)",
      email: "officer.municipal@govrti.gov.in",
      mobile: "9800000104",
      deptCode: "MUNC",
    },
  ];

  const officerMap = new Map<string, string>();
  for (const spec of officerSpecs) {
    const deptId = deptMap.get(spec.deptCode);
    const officer = await UserModel.findOneAndUpdate(
      { email: spec.email },
      {
        name: spec.name,
        email: spec.email,
        passwordHash: officerHash,
        mobile: spec.mobile,
        role: "officer",
        departmentId: deptId,
        address: `${spec.deptCode} Directorate Office`,
        isActive: true,
      },
      { upsert: true, new: true }
    );
    officerMap.set(spec.deptCode, String(officer._id));
  }
  console.log(`Seeded ${officerMap.size} government officers.`);

  // 5. Seed 5 Citizens
  const citizenPass = process.env.SEED_CITIZEN_PASSWORD || "ChangeMeCitizen@2026";
  const citizenHash = await hashPassword(citizenPass);
  const citizenSpecs = [
    { name: "Aarav Patel", email: "aarav.patel@example.in", mobile: "9811111001", address: "14 MG Road, Pune" },
    { name: "Priya Nair", email: "priya.nair@example.in", mobile: "9811111002", address: "22 Marine Drive, Kochi" },
    { name: "Rohan Gupta", email: "rohan.gupta@example.in", mobile: "9811111003", address: "8 Civil Lines, Jaipur" },
    { name: "Sneha Reddy", email: "sneha.reddy@example.in", mobile: "9811111004", address: "45 Jubilee Hills, Hyderabad" },
    { name: "Karan Singh", email: "karan.singh@example.in", mobile: "9811111005", address: "19 Sector 17, Chandigarh" },
  ];

  const citizens = [];
  for (const c of citizenSpecs) {
    const doc = await UserModel.findOneAndUpdate(
      { email: c.email },
      {
        ...c,
        passwordHash: citizenHash,
        role: "citizen",
        isActive: true,
      },
      { upsert: true, new: true }
    );
    citizens.push(doc);
  }
  console.log(`Seeded ${citizens.length} sample citizens.`);

  // 6. Seed Sample RTI Applications (only if none exist yet)
  const existingCount = await RtiApplicationModel.countDocuments();
  if (existingCount === 0) {
    const pwdId = deptMap.get("PWD")!;
    const eduId = deptMap.get("EDU")!;
    const hlthId = deptMap.get("HLTH")!;
    const muncId = deptMap.get("MUNC")!;

    const sampleRtis = [
      {
        applicationNumber: "RTI-2026-1001A1",
        citizenId: citizens[0]._id,
        applicantName: citizens[0].name,
        applicantEmail: citizens[0].email,
        applicantMobile: citizens[0].mobile,
        applicantAddress: citizens[0].address,
        subject: "Road resurfacing expenditure and contractor details for NH-48 bypass",
        description:
          "Please provide: 1) Total sanctioned budget for resurfacing the 4.5 km NH-48 bypass stretch in FY 2025-26. 2) Name of the awarded contractor and tender reference number. 3) Date of quality inspection and defect liability period.",
        category: "Infrastructure & Public Works",
        departmentId: pwdId,
        assignedOfficerId: officerMap.get("PWD"),
        status: "Responded" as const,
        aiClassification: {
          category: "Infrastructure & Public Works",
          keywords: ["road resurfacing", "tender", "contractor", "NH-48", "budget"],
          recommendedDepartmentId: pwdId,
          recommendedDepartmentName: "Public Works Department",
          confidenceScore: 0.96,
          reasoning: "Request concerns highway resurfacing budget, tender, and contractor inspection under PWD.",
          analyzedAt: new Date(),
        },
        officialResponseText:
          "With reference to RTI-2026-1001A1:\n1. Total sanctioned budget for the 4.5 km resurfacing work under Head 5054 is Rs. 4.82 Crore.\n2. Tender Reference PWD/NH/2025/114 was awarded to M/s Bharat Infra Projects.\n3. Quality inspection was completed on 14-Jan-2026 with a 36-month defect liability period.",
      },
      {
        applicationNumber: "RTI-2026-1002B2",
        citizenId: citizens[1]._id,
        applicantName: citizens[1].name,
        applicantEmail: citizens[1].email,
        applicantMobile: citizens[1].mobile,
        applicantAddress: citizens[1].address,
        subject: "Status of Post-Matric Scholarship disbursement for 2025-26 academic year",
        description:
          "Kindly share district-wise number of pending Post-Matric Scholarship applications for 2025-26, reasons for delay in DBT disbursement, and expected timeline for clearing verified applications.",
        category: "Education & Scholarships",
        departmentId: eduId,
        assignedOfficerId: officerMap.get("EDU"),
        status: "Assigned" as const,
        aiClassification: {
          category: "Education & Scholarships",
          keywords: ["scholarship", "DBT", "disbursement", "academic year"],
          recommendedDepartmentId: eduId,
          recommendedDepartmentName: "Education Department",
          confidenceScore: 0.94,
          reasoning: "Concerns Post-Matric Scholarship disbursement managed by the Education Department.",
          analyzedAt: new Date(),
        },
      },
      {
        applicationNumber: "RTI-2026-1003C3",
        citizenId: citizens[2]._id,
        applicantName: citizens[2].name,
        applicantEmail: citizens[2].email,
        applicantMobile: citizens[2].mobile,
        applicantAddress: citizens[2].address,
        subject: "Availability of essential medicines and ICU beds at District Civil Hospital",
        description:
          "Please provide current sanctioned vs filled doctor positions, functional ICU bed count, and list of essential medicines out of stock during Q1 2026 at the District Civil Hospital.",
        category: "Healthcare & Sanitation",
        departmentId: hlthId,
        assignedOfficerId: officerMap.get("HLTH"),
        status: "Under Review" as const,
        aiClassification: {
          category: "Healthcare & Sanitation",
          keywords: ["ICU beds", "essential medicines", "civil hospital", "doctors"],
          recommendedDepartmentId: hlthId,
          recommendedDepartmentName: "Health Department",
          confidenceScore: 0.95,
          reasoning: "Pertains to public hospital staffing, ICU capacity, and medicine inventory under Health Department.",
          analyzedAt: new Date(),
        },
      },
      {
        applicationNumber: "RTI-2026-1004D4",
        citizenId: citizens[3]._id,
        applicantName: citizens[3].name,
        applicantEmail: citizens[3].email,
        applicantMobile: citizens[3].mobile,
        applicantAddress: citizens[3].address,
        subject: "Ward 12 stormwater drain desilting contract and completion report",
        description:
          "Provide copies of work order, pre-monsoon desilting schedule, and expenditure bills cleared for Ward 12 stormwater drains in 2026.",
        category: "Municipal & Civic Services",
        departmentId: null,
        assignedOfficerId: null,
        status: "Pending Assignment" as const,
        aiClassification: {
          category: "Municipal & Civic Services",
          keywords: ["stormwater drain", "desilting", "ward 12", "municipal"],
          recommendedDepartmentId: muncId,
          recommendedDepartmentName: "Municipal Corporation",
          confidenceScore: 0.92,
          reasoning: "Urban ward-level stormwater drainage and desilting fall under Municipal Corporation.",
          analyzedAt: new Date(),
        },
      },
    ];

    for (const item of sampleRtis) {
      const { officialResponseText, ...appData } = item;
      const appDoc = await RtiApplicationModel.create({
        ...appData,
        statusHistory: [
          {
            status: "Submitted",
            changedBy: appData.citizenId,
            changedByRole: "citizen",
            remarks: "Submitted via citizen portal.",
            timestamp: new Date(Date.now() - 86400000 * 3),
          },
          {
            status: appData.status,
            changedBy: admin._id,
            changedByRole: "admin",
            remarks: `Seeded in ${appData.status} state.`,
            timestamp: new Date(),
          },
        ],
      });

      if (officialResponseText && appData.assignedOfficerId) {
        const draft = await AiDraftModel.create({
          applicationId: appDoc._id,
          generatedContent: officialResponseText,
          editedContent: officialResponseText,
          missingInformation: [],
          historicalReferences: [],
          generatedBy: appData.assignedOfficerId,
          approvedBy: appData.assignedOfficerId,
          approvalStatus: "approved",
          modelUsed: "gemini-2.5-flash",
        });

        const resp = await RtiResponseModel.create({
          applicationId: appDoc._id,
          draftId: draft._id,
          responseContent: officialResponseText,
          officerId: appData.assignedOfficerId,
          approvedAt: new Date(),
          sentAt: new Date(),
        });

        if (env.hasGeminiConfig()) {
          await upsertApplicationEmbedding({
            applicationId: String(appDoc._id),
            responseId: String(resp._id),
            departmentId: String(appDoc.departmentId),
            content: `Subject: ${appDoc.subject}\nCategory: ${appDoc.category}\nQuestions: ${appDoc.description}\nOfficial Response: ${officialResponseText}`,
          }).catch(() => {});
        }
      } else if (env.hasGeminiConfig()) {
        await upsertApplicationEmbedding({
          applicationId: String(appDoc._id),
          departmentId: appDoc.departmentId ? String(appDoc.departmentId) : null,
          content: `Subject: ${appDoc.subject}\nCategory: ${appDoc.category}\nQuestions: ${appDoc.description}`,
        }).catch(() => {});
      }
    }

    await NotificationModel.create({
      userId: citizens[0]._id,
      title: "Official Response Ready: RTI-2026-1001A1",
      message: "Your RTI response from Public Works Department is ready to download.",
      type: "success",
      isRead: false,
    });

    await AuditLogModel.create({
      userId: admin._id,
      action: "DATABASE_SEEDED",
      resource: "system",
      resourceId: "seed",
      metadata: { departments: deptMap.size, sampleRtis: sampleRtis.length },
    });

    console.log(`Seeded ${sampleRtis.length} sample RTI applications.`);
  } else {
    console.log(`Skipped RTI seeding (${existingCount} applications already exist).`);
  }

  console.log("Seeding complete!");
  process.exit(0);
}

main().catch((err) => {
  console.error("Seeding failed:", err);
  process.exit(1);
});
