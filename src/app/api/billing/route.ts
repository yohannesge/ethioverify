import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { Pool } from "pg";
import {
  getUserFromToken,
  SESSION_COOKIE_NAME,
  updateUserPlan,
} from "@/lib/serverStore";

const DATABASE_URL = process.env.DATABASE_URL?.trim() || "";
const globalForPay = globalThis as unknown as { ethioverifyPayPool?: Pool };

function getPayPool(): Pool | null {
  if (!DATABASE_URL) return null;
  if (!globalForPay.ethioverifyPayPool) {
    globalForPay.ethioverifyPayPool = new Pool({
      connectionString: DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    });
  }
  return globalForPay.ethioverifyPayPool;
}

function getBillingConfig() {
  return {
    priceEtb: Number(process.env.PRO_PRICE_ETB?.trim() || "500"),
    period: "month",
    accountHolder:
      process.env.PAYMENT_ACCOUNT_NAME?.trim() || "Configure PAYMENT_ACCOUNT_NAME",
    telebirrNumber:
      process.env.TELEBIRR_NUMBER?.trim() || "Configure TELEBIRR_NUMBER",
    cbeAccount:
      process.env.CBE_ACCOUNT_NUMBER?.trim() || "Configure CBE_ACCOUNT_NUMBER",
  };
}

export async function GET() {
  return NextResponse.json(getBillingConfig());
}

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const user = await getUserFromToken(
    cookieStore.get(SESSION_COOKIE_NAME)?.value
  );
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    paymentRef?: string;
    method?: "telebirr" | "cbe";
    senderAccount?: string;
  };

  const ref = (body.paymentRef ?? "").trim();
  const senderAccount = (body.senderAccount ?? "").trim();
  const method = body.method === "cbe" ? "cbe" : "telebirr";

  if (senderAccount.length < 6) {
    return NextResponse.json(
      { error: "Enter the phone or bank account number you paid from." },
      { status: 400 }
    );
  }

  if (ref.length < 5) {
    return NextResponse.json(
      { error: "Enter a valid Telebirr or CBE transaction reference ID." },
      { status: 400 }
    );
  }

  const config = getBillingConfig();
  const pool = getPayPool();

  if (pool) {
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

    const duplicate = await pool.query(
      `SELECT 1 FROM ethioverify_payments WHERE reference_id = $1 LIMIT 1`,
      [ref]
    );
    if (duplicate.rowCount && duplicate.rowCount > 0) {
      return NextResponse.json(
        { error: "This transaction reference was already submitted." },
        { status: 409 }
      );
    }

    await pool.query(
      `INSERT INTO ethioverify_payments
       (id, user_id, user_email, method, sender_account, reference_id, amount_etb, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending')`,
      [
        crypto.randomUUID(),
        user.id,
        user.email,
        method,
        senderAccount,
        ref,
        config.priceEtb,
      ]
    );
  }

  return NextResponse.json({
    ok: true,
    status: "pending",
    amountEtb: config.priceEtb,
    reference: ref,
    message: `Payment request (${config.priceEtb} ETB, Ref: ${ref}) submitted. Your account upgrades to PRO once confirmed.`,
  });
}

export async function PATCH(request: Request) {
  const adminKey = process.env.ADMIN_APPROVE_KEY?.trim();
  const providedKey = request.headers.get("x-admin-key")?.trim();
  if (!adminKey || providedKey !== adminKey) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    reference?: string;
  };
  const ref = (body.reference ?? "").trim();
  const pool = getPayPool();
  if (!pool || !ref) {
    return NextResponse.json({ error: "Reference required." }, { status: 400 });
  }

  const res = await pool.query(
    `UPDATE ethioverify_payments SET status = 'approved'
     WHERE reference_id = $1 RETURNING user_id`,
    [ref]
  );
  const row = res.rows[0];
  if (!row) {
    return NextResponse.json({ error: "Payment not found." }, { status: 404 });
  }

  await updateUserPlan({ userId: row.user_id, plan: "pro" });
  return NextResponse.json({ ok: true, status: "approved", reference: ref });
}
