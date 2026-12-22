import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { Pool } from "pg";
import { getUserFromToken, SESSION_COOKIE_NAME } from "@/lib/serverStore";

const DATABASE_URL = process.env.DATABASE_URL?.trim() || "";
const globalForKeys = globalThis as unknown as { ethioverifyKeysPool?: Pool };

function getKeysPool(): Pool | null {
  if (!DATABASE_URL) return null;
  if (!globalForKeys.ethioverifyKeysPool) {
    globalForKeys.ethioverifyKeysPool = new Pool({
      connectionString: DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    });
  }
  return globalForKeys.ethioverifyKeysPool;
}

async function ensureKeysTable(pool: Pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ethioverify_api_keys (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      label TEXT NOT NULL,
      key_prefix TEXT NOT NULL,
      key_hash TEXT UNIQUE NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

export async function GET() {
  const cookieStore = await cookies();
  const user = await getUserFromToken(
    cookieStore.get(SESSION_COOKIE_NAME)?.value
  );
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  const pool = getKeysPool();
  if (!pool) return NextResponse.json({ keys: [] });

  await ensureKeysTable(pool);
  const res = await pool.query(
    `SELECT id, label, key_prefix, created_at FROM ethioverify_api_keys WHERE user_id = $1 ORDER BY created_at DESC LIMIT 10`,
    [user.id]
  );
  return NextResponse.json({ keys: res.rows });
}

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const user = await getUserFromToken(
    cookieStore.get(SESSION_COOKIE_NAME)?.value
  );
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  const pool = getKeysPool();
  if (!pool) {
    return NextResponse.json(
      { error: "DATABASE_URL is not configured." },
      { status: 500 }
    );
  }

  await ensureKeysTable(pool);
  const body = (await request.json().catch(() => ({}))) as { label?: string };
  const label = (body.label ?? "LMS / Integration Key").trim().slice(0, 60);

  const rawKey = `ev_live_${crypto.randomBytes(20).toString("hex")}`;
  const keyHash = crypto.createHash("sha256").update(rawKey).digest("hex");
  const keyPrefix = rawKey.slice(0, 14);

  await pool.query(
    `INSERT INTO ethioverify_api_keys (id, user_id, label, key_prefix, key_hash) VALUES ($1, $2, $3, $4, $5)`,
    [crypto.randomUUID(), user.id, label, keyPrefix, keyHash]
  );

  return NextResponse.json({
    ok: true,
    apiKey: rawKey,
    label,
    prefix: keyPrefix,
  });
}
