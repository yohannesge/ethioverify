import crypto from "crypto";
import fs from "fs";
import path from "path";

export type UserRole = "teacher" | "student";

export interface PublicUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  studentId?: string;
}

interface StoredUser extends PublicUser {
  salt: string;
  passwordHash: string;
}

export interface StoredSubmission {
  id: string;
  ownerUserId: string | null;
  studentName: string;
  studentId: string;
  savedAt: string;
  draft: string;
  aiScore: number;
  pasteRatio: number;
  similarity: number;
  riskLevel: "Low" | "Medium" | "High";
}

interface DatabaseShape {
  users: StoredUser[];
  submissions: StoredSubmission[];
}

const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "ethioverify-db.json");
const SESSION_SECRET =
  process.env.SESSION_SECRET || "ethioverify-dev-secret-change-in-prod";
export const SESSION_COOKIE_NAME = "ethioverify_session";

function readDb(): DatabaseShape {
  try {
    if (!fs.existsSync(DB_FILE)) {
      return { users: [], submissions: [] };
    }
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<DatabaseShape>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
    };
  } catch {
    return { users: [], submissions: [] };
  }
}

function writeDb(db: DatabaseShape): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf8");
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    studentId: user.studentId,
  };
}

export function createSessionToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, iat: Date.now() })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function getUserFromToken(token?: string): PublicUser | null {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;

  const expected = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (
    sigBuf.length !== expBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expBuf)
  ) {
    return null;
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { uid?: string };
    if (!decoded.uid) return null;
    const db = readDb();
    const found = db.users.find((u) => u.id === decoded.uid);
    return found ? toPublicUser(found) : null;
  } catch {
    return null;
  }
}

export function registerBackendUser(params: {
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
  studentId?: string;
}): { user?: PublicUser; error?: string } {
  const fullName = params.fullName.trim();
  const email = params.email.trim().toLowerCase();
  const password = params.password;
  const role: UserRole = params.role === "student" ? "student" : "teacher";

  if (!fullName || !email.includes("@") || password.length < 6) {
    return {
      error: "Enter full name, valid email, and password (6+ characters).",
    };
  }

  const db = readDb();
  if (db.users.some((u) => u.email === email)) {
    return { error: "An account with this email already exists." };
  }

  const salt = crypto.randomBytes(16).toString("hex");
  const created: StoredUser = {
    id: crypto.randomUUID(),
    fullName,
    email,
    role,
    studentId: role === "student" ? params.studentId?.trim() || "N/A" : undefined,
    salt,
    passwordHash: hashPassword(password, salt),
  };

  db.users.unshift(created);
  writeDb(db);
  return { user: toPublicUser(created) };
}

export function verifyBackendUser(params: {
  email: string;
  password: string;
}): { user?: PublicUser; error?: string } {
  const email = params.email.trim().toLowerCase();
  const db = readDb();
  const found = db.users.find((u) => u.email === email);
  if (!found) {
    return { error: "Invalid email or password." };
  }

  const computed = Buffer.from(hashPassword(params.password, found.salt), "hex");
  const stored = Buffer.from(found.passwordHash, "hex");
  if (
    computed.length !== stored.length ||
    !crypto.timingSafeEqual(computed, stored)
  ) {
    return { error: "Invalid email or password." };
  }

  return { user: toPublicUser(found) };
}

export function listBackendSubmissions(user: PublicUser): StoredSubmission[] {
  const db = readDb();
  if (user.role === "teacher") {
    return db.submissions;
  }
  return db.submissions.filter((item) => item.ownerUserId === user.id);
}

export function addBackendSubmission(
  user: PublicUser,
  input: Omit<StoredSubmission, "id" | "ownerUserId" | "savedAt">
): StoredSubmission {
  const db = readDb();
  const created: StoredSubmission = {
    id: crypto.randomUUID(),
    ownerUserId: user.id,
    studentName: input.studentName.trim() || user.fullName,
    studentId: input.studentId.trim() || user.studentId || "N/A",
    savedAt: new Date().toLocaleString(),
    draft: input.draft,
    aiScore: input.aiScore,
    pasteRatio: input.pasteRatio,
    similarity: input.similarity,
    riskLevel: input.riskLevel,
  };
  db.submissions = [created, ...db.submissions].slice(0, 200);
  writeDb(db);
  return created;
}

export function removeBackendSubmission(
  user: PublicUser,
  id: string
): boolean {
  const db = readDb();
  const target = db.submissions.find((s) => s.id === id);
  if (!target) return false;
  if (user.role !== "teacher" && target.ownerUserId !== user.id) {
    return false;
  }
  db.submissions = db.submissions.filter((s) => s.id !== id);
  writeDb(db);
  return true;
}
