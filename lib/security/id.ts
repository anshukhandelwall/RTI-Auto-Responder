import crypto from "crypto";

export function generateApplicationNumber(): string {
  const year = new Date().getFullYear();
  const randomPart = crypto.randomBytes(3).toString("hex").toUpperCase();
  const timestampSuffix = String(Date.now()).slice(-4);
  return `RTI-${year}-${timestampSuffix}${randomPart}`;
}
