import crypto from "crypto";
import { NextResponse } from "next/server";
import { Pool } from "pg";
import { updateUserPlan } from "@/lib/serverStore";

const DATABASE_URL = process.env.DATABASE_URL?.trim() || "";
const globalForAdmin = globalThis as unknown as { ethioverifyAdminPool?: Pool };

function getAdminPool(): Pool | null {
  if (!DATABASE_URL) return null;
  if (!globalForAdmin.ethioverifyAdminPool) {
    globalForAdmin.ethioverifyAdminPool = new Pool({
      connectionString: DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    });
  }
  return globalForAdmin.ethioverifyAdminPool;
}

function isAuthorized(request: Request): boolean {
  const adminKey = process.env.ADMIN_APPROVE_KEY?.trim();
  const provided = request.headers.get("x-admin-key")?.trim();
  return Boolean(adminKey && provided && provided === adminKey);
}

async function ensureAdminTables(pool: Pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ethioverify_courses (
      id TEXT PRIMARY KEY,
      department TEXT NOT NULL,
      course_code TEXT NOT NULL,
      course_title TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ethioverify_payments (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      user_email TEXT NOT NULL,
      method TEXT NOT NULL,
      sender_account TEXT NOT NULL,
      reference_id TEXT UNIQUE NOT NULL,
      amount_etb INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Invalid admin key." }, { status: 401 });
  }
  const pool = getAdminPool();
  if (!pool) {
    return NextResponse.json(
      { error: "DATABASE_URL is not configured." },
      { status: 500 }
    );
  }
  await ensureAdminTables(pool);
  const [coursesRes, paymentsRes] = await Promise.all([
    pool.query(
      `SELECT id, department, course_code, course_title FROM ethioverify_courses ORDER BY created_at DESC LIMIT 100`
    ),
    pool.query(
      `SELECT id, user_email, method, sender_account, reference_id, amount_etb, status FROM ethioverify_payments ORDER BY created_at DESC LIMIT 100`
    ),
  ]);
  return NextResponse.json({
    courses: coursesRes.rows,
    payments: paymentsRes.rows,
  });
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Invalid admin key." }, { status: 401 });
  }
  const pool = getAdminPool();
  if (!pool) {
    return NextResponse.json(
      { error: "DATABASE_URL is not configured." },
      { status: 500 }
    );
  }
  await ensureAdminTables(pool);
  const body = (await request.json().catch(() => ({}))) as {
    action?: "add_course" | "approve_payment";
    department?: string;
    courseCode?: string;
    courseTitle?: string;
    referenceId?: string;
  };

  if (body.action === "approve_payment") {
    const ref = (body.referenceId ?? "").trim();
    if (!ref) {
      return NextResponse.json(
        { error: "Reference ID is required." },
        { status: 400 }
      );
    }
    const updated = await pool.query(
      `UPDATE ethioverify_payments SET status = 'approved' WHERE reference_id = $1 RETURNING user_id`,
      [ref]
    );
    const row = updated.rows[0];
    if (!row) {
      return NextResponse.json(
        { error: "Payment reference not found." },
        { status: 404 }
      );
    }
    await updateUserPlan({ userId: row.user_id, plan: "pro" });
    return NextResponse.json({ ok: true, approved: ref });
  }

  const department = (body.department ?? "").trim();
  const courseCode = (body.courseCode ?? "").trim().toUpperCase();
  const courseTitle = (body.courseTitle ?? "").trim();
  if (!department || !courseCode || !courseTitle) {
    return NextResponse.json(
      { error: "Enter department, course code, and course title." },
      { status: 400 }
    );
  }
  await pool.query(
    `INSERT INTO ethioverify_courses (id, department, course_code, course_title) VALUES ($1, $2, $3, $4)`,
    [crypto.randomUUID(), department, courseCode, courseTitle]
  );
  return NextResponse.json({ ok: true });
}
