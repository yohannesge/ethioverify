import crypto from "crypto";
import fs from "fs";
import path from "path";
import { Pool } from "pg";

export type UserRole = "teacher" | "student";

export interface PublicUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  studentId?: string;
  plan?: "free" | "pro";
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

const DATABASE_URL = process.env.DATABASE_URL?.trim() || "";
const globalForPg = globalThis as unknown as {
  ethioverifyPool?: Pool;
  ethioverifySchemaReady?: Promise<void>;
};

function getPool(): Pool | null {
  if (!DATABASE_URL) return null;
  if (!globalForPg.ethioverifyPool) {
    const isLocal =
      DATABASE_URL.includes("localhost") || DATABASE_URL.includes("127.0.0.1");
    globalForPg.ethioverifyPool = new Pool({
      connectionString: DATABASE_URL,
      ssl: isLocal ? false : { rejectUnauthorized: false },
    });
  }
  return globalForPg.ethioverifyPool;
}

async function ensurePgSchema(pool: Pool): Promise<void> {
  if (!globalForPg.ethioverifySchemaReady) {
    globalForPg.ethioverifySchemaReady = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS ethioverify_users (
          id TEXT PRIMARY KEY,
          full_name TEXT NOT NULL,
          email TEXT UNIQUE NOT NULL,
          role TEXT NOT NULL,
          student_id TEXT,
          plan TEXT NOT NULL DEFAULT 'free',
          salt TEXT NOT NULL,
          password_hash TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS ethioverify_submissions (
          id TEXT PRIMARY KEY,
          owner_user_id TEXT,
          student_name TEXT NOT NULL,
          student_id TEXT NOT NULL,
          saved_at TEXT NOT NULL,
          draft TEXT NOT NULL,
          ai_score INTEGER NOT NULL DEFAULT 0,
          paste_ratio INTEGER NOT NULL DEFAULT 0,
          similarity INTEGER NOT NULL DEFAULT 0,
          risk_level TEXT NOT NULL DEFAULT 'Low',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
    })();
  }
  await globalForPg.ethioverifySchemaReady;
}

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

function toPublicUser(user: {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  studentId?: string | null;
  plan?: string | null;
}): PublicUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    studentId: user.studentId ?? undefined,
    plan: user.plan === "pro" ? "pro" : "free",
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
export async function getUserFromToken(
  token?: string
): Promise<PublicUser | null> {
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

    const pool = getPool();
    if (pool) {
      await ensurePgSchema(pool);
      await pool.query(
        `ALTER TABLE ethioverify_users ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'free';`
      );
      const res = await pool.query(
        `SELECT id, full_name, email, role, student_id, plan
         FROM ethioverify_users WHERE id = $1 LIMIT 1`,
        [decoded.uid]
      );
      const row = res.rows[0];
      if (!row) return null;
      return toPublicUser({
        id: row.id,
        fullName: row.full_name,
        email: row.email,
        role: row.role === "student" ? "student" : "teacher",
        studentId: row.student_id,
        plan: row.plan,
      });
    }

    const db = readDb();
    const found = db.users.find((u) => u.id === decoded.uid);
    return found ? toPublicUser(found) : null;
  } catch {
    return null;
  }
}

export async function registerBackendUser(params: {
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
  studentId?: string;
}): Promise<{ user?: PublicUser; error?: string }> {
  const fullName = params.fullName.trim();
  const email = params.email.trim().toLowerCase();
  const password = params.password;
  const role: UserRole = params.role === "student" ? "student" : "teacher";

  if (!fullName || !email.includes("@") || password.length < 6) {
    return {
      error: "Enter full name, valid email, and password (6+ characters).",
    };
  }

  const salt = crypto.randomInt(100000, 1000000).toString();
  const passwordHash = hashPassword(password, salt);
  const id = crypto.randomUUID();
  const studentId =
    role === "student" ? params.studentId?.trim() || "N/A" : undefined;

  const pool = getPool();
  if (pool) {
    await ensurePgSchema(pool);
    const exists = await pool.query(
      `SELECT 1 FROM ethioverify_users WHERE email = $1 LIMIT 1`,
      [email]
    );
    if (exists.rowCount && exists.rowCount > 0) {
      return { error: "An account with this email already exists." };
    }
    await pool.query(
      `INSERT INTO ethioverify_users (id, full_name, email, role, student_id, salt, password_hash)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [id, fullName, email, role, studentId ?? null, salt, passwordHash]
    );
    return {
      user: toPublicUser({ id, fullName, email, role, studentId, plan: "free" }),
    };
  }

  const db = readDb();
  if (db.users.some((u) => u.email === email)) {
    return { error: "An account with this email already exists." };
  }

  const created: StoredUser = {
    id,
    fullName,
    email,
    role,
    studentId,
    plan: "free",
    salt,
    passwordHash,
  };
  db.users.unshift(created);
  writeDb(db);
  return { user: toPublicUser(created) };
}

export async function verifyBackendUser(params: {
  email: string;
  password: string;
}): Promise<{ user?: PublicUser; error?: string }> {
  const email = params.email.trim().toLowerCase();
  const pool = getPool();

  if (pool) {
    await ensurePgSchema(pool);
    await pool.query(
      `ALTER TABLE ethioverify_users ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'free';`
    );
    const res = await pool.query(
      `SELECT id, full_name, email, role, student_id, plan, salt, password_hash
       FROM ethioverify_users WHERE email = $1 LIMIT 1`,
      [email]
    );
    const found = res.rows[0];
    if (!found) {
      return { error: "Invalid email or password." };
    }
    const computed = Buffer.from(
      hashPassword(params.password, found.salt),
      "hex"
    );
    const stored = Buffer.from(found.password_hash, "hex");
    if (
      computed.length !== stored.length ||
      !crypto.timingSafeEqual(computed, stored)
    ) {
      return { error: "Invalid email or password." };
    }
    return {
      user: toPublicUser({
        id: found.id,
        fullName: found.full_name,
        email: found.email,
        role: found.role === "student" ? "student" : "teacher",
        studentId: found.student_id,
        plan: found.plan,
      }),
    };
  }

  const db = readDb();
  const found = db.users.find((u) => u.email === email);
  if (!found) {
    return { error: "Invalid email or password." };
  }

  const computed = Buffer.from(
    hashPassword(params.password, found.salt),
    "hex"
  );
  const stored = Buffer.from(found.passwordHash, "hex");
  if (
    computed.length !== stored.length ||
    !crypto.timingSafeEqual(computed, stored)
  ) {
    return { error: "Invalid email or password." };
  }

  return { user: toPublicUser(found) };
}
export async function listBackendSubmissions(
  user: PublicUser
): Promise<StoredSubmission[]> {
  const pool = getPool();
  if (pool) {
    await ensurePgSchema(pool);
    const res =
      user.role === "teacher"
        ? await pool.query(
            `SELECT id, owner_user_id, student_name, student_id, saved_at, draft, ai_score, paste_ratio, similarity, risk_level
             FROM ethioverify_submissions ORDER BY created_at DESC LIMIT 200`
          )
        : await pool.query(
            `SELECT id, owner_user_id, student_name, student_id, saved_at, draft, ai_score, paste_ratio, similarity, risk_level
             FROM ethioverify_submissions WHERE owner_user_id = $1 ORDER BY created_at DESC LIMIT 200`,
            [user.id]
          );
    return res.rows.map((r) => ({
      id: r.id,
      ownerUserId: r.owner_user_id,
      studentName: r.student_name,
      studentId: r.student_id,
      savedAt: r.saved_at,
      draft: r.draft,
      aiScore: Number(r.ai_score),
      pasteRatio: Number(r.paste_ratio),
      similarity: Number(r.similarity),
      riskLevel:
        r.risk_level === "High" || r.risk_level === "Medium"
          ? r.risk_level
          : "Low",
    }));
  }

  const db = readDb();
  if (user.role === "teacher") {
    return db.submissions;
  }
  return db.submissions.filter((item) => item.ownerUserId === user.id);
}

export async function addBackendSubmission(
  user: PublicUser,
  input: Omit<StoredSubmission, "id" | "ownerUserId" | "savedAt">
): Promise<StoredSubmission> {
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

  const pool = getPool();
  if (pool) {
    await ensurePgSchema(pool);
    await pool.query(
      `INSERT INTO ethioverify_submissions
       (id, owner_user_id, student_name, student_id, saved_at, draft, ai_score, paste_ratio, similarity, risk_level)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        created.id,
        created.ownerUserId,
        created.studentName,
        created.studentId,
        created.savedAt,
        created.draft,
        created.aiScore,
        created.pasteRatio,
        created.similarity,
        created.riskLevel,
      ]
    );
    return created;
  }

  const db = readDb();
  db.submissions = [created, ...db.submissions].slice(0, 200);
  writeDb(db);
  return created;
}

export async function removeBackendSubmission(
  user: PublicUser,
  id: string
): Promise<boolean> {
  const pool = getPool();
  if (pool) {
    await ensurePgSchema(pool);
    const res =
      user.role === "teacher"
        ? await pool.query(
            `DELETE FROM ethioverify_submissions WHERE id = $1`,
            [id]
          )
        : await pool.query(
            `DELETE FROM ethioverify_submissions WHERE id = $1 AND owner_user_id = $2`,
            [id, user.id]
          );
    return Boolean(res.rowCount && res.rowCount > 0);
  }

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

const RESET_TOKENS_MEM = new Map<string, { email: string; expiresAt: number }>();

export async function createPasswordResetToken(
  rawEmail: string
): Promise<{ token?: string; error?: string }> {
  const email = rawEmail.trim().toLowerCase();
  if (!email.includes("@")) {
    return { error: "Enter a valid email address." };
  }

  const token = crypto.randomInt(100000, 1000000).toString();
  const expiresAt = Date.now() + 1000 * 60 * 30;
  const pool = getPool();

  if (pool) {
    await ensurePgSchema(pool);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS ethioverify_password_resets (
        token TEXT PRIMARY KEY,
        email TEXT NOT NULL,
        expires_at BIGINT NOT NULL
      );
    `);
    const found = await pool.query(
      `SELECT 1 FROM ethioverify_users WHERE email = $1 LIMIT 1`,
      [email]
    );
    if (!found.rowCount) {
      return { error: "No account found with that email." };
    }
    await pool.query(
      `INSERT INTO ethioverify_password_resets (token, email, expires_at)
       VALUES ($1, $2, $3)`,
      [token, email, expiresAt]
    );
    return { token };
  }

  const db = readDb();
  if (!db.users.some((u) => u.email === email)) {
    return { error: "No account found with that email." };
  }
  RESET_TOKENS_MEM.set(token, { email, expiresAt });
  return { token };
}

export async function resetPasswordWithToken(params: {
  token: string;
  newPassword: string;
}): Promise<{ ok?: boolean; error?: string }> {
  const token = params.token.trim();
  const newPassword = params.newPassword;
  if (!token || newPassword.length < 6) {
    return { error: "Provide reset code and a password of 6+ characters." };
  }

  const salt = crypto.randomBytes(16).toString("hex");
  const passwordHash = hashPassword(newPassword, salt);
  const pool = getPool();

  if (pool) {
    await ensurePgSchema(pool);
    const res = await pool.query(
      `SELECT email, expires_at FROM ethioverify_password_resets WHERE token = $1 LIMIT 1`,
      [token]
    );
    const row = res.rows[0];
    if (!row || Number(row.expires_at) < Date.now()) {
      return { error: "Reset code is invalid or expired." };
    }
    await pool.query(
      `UPDATE ethioverify_users SET salt = $1, password_hash = $2 WHERE email = $3`,
      [salt, passwordHash, row.email]
    );
    await pool.query(`DELETE FROM ethioverify_password_resets WHERE token = $1`, [
      token,
    ]);
    return { ok: true };
  }

  const record = RESET_TOKENS_MEM.get(token);
  if (!record || record.expiresAt < Date.now()) {
    return { error: "Reset code is invalid or expired." };
  }
  const db = readDb();
  const target = db.users.find((u) => u.email === record.email);
  if (!target) return { error: "Account not found." };
  target.salt = salt;
  target.passwordHash = passwordHash;
  writeDb(db);
  RESET_TOKENS_MEM.delete(token);
  return { ok: true };
}

export async function updateUserPlan(params: {
  userId: string;
  plan: "free" | "pro";
}): Promise<boolean> {
  const pool = getPool();
  if (pool) {
    await ensurePgSchema(pool);
    await pool.query(
      `ALTER TABLE ethioverify_users ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'free';`
    );
    const res = await pool.query(
      `UPDATE ethioverify_users SET plan = $1 WHERE id = $2`,
      [params.plan, params.userId]
    );
    return Boolean(res.rowCount && res.rowCount > 0);
  }
  const db = readDb();
  const target = db.users.find((u) => u.id === params.userId);
  if (!target) return false;
  target.plan = params.plan;
  writeDb(db);
  return true;
}
