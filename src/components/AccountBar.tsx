"use client";

import React, { useState } from "react";

export type UserRole = "teacher" | "student";

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  studentId?: string;
  plan?: "free" | "pro";
}

export function AccountBar({
  user,
  onAuthChange,
}: {
  user: AuthUser | null;
  onAuthChange: (next: AuthUser | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"login" | "register" | "forgot" | "reset">(
    "register"
  );
  const [role, setRole] = useState<UserRole>("teacher");
  const [fullName, setFullName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [billingOpen, setBillingOpen] = useState(false);
  const [paymentRef, setPaymentRef] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (user) {
    const isPro = user.plan === "pro";

    const openBillingBox = async () => {
      const nextOpen = !billingOpen;
      setBillingOpen(nextOpen);
      setError("");
      if (nextOpen) {
        const res = await fetch("/api/billing").catch(() => null);
        if (res && res.ok) {
          const info = (await res.json()) as {
            priceEtb: number;
            accountHolder: string;
            telebirrNumber: string;
            cbeAccount: string;
          };
          setStatusMsg(
            `Price: ${info.priceEtb} ETB/month | Name: ${info.accountHolder} | Telebirr: ${info.telebirrNumber} | CBE: ${info.cbeAccount}`
          );
        }
      }
    };

    const handleUpgrade = async (e: React.FormEvent) => {
      e.preventDefault();
      setError("");
      setBusy(true);
      try {
        const methodInput = (
          e.currentTarget.querySelector(
            'select[name="method"]'
          ) as HTMLSelectElement | null
        )?.value;
        const senderInput = (
          e.currentTarget.querySelector(
            'input[name="senderAccount"]'
          ) as HTMLInputElement | null
        )?.value;

        const res = await fetch("/api/billing", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            method: methodInput === "cbe" ? "cbe" : "telebirr",
            senderAccount: senderInput ?? "",
            paymentRef,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          message?: string;
          error?: string;
        };
        if (!res.ok) {
          setError(data.error || "Could not submit payment.");
          return;
        }
        setStatusMsg(data.message || "Payment submitted for verification.");
        setPaymentRef("");
      } catch {
        setError("Network error. Please try again.");
      } finally {
        setBusy(false);
      }
    };

    return (
      <div className="relative flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs print:hidden">
        <span className="rounded-full bg-cyan-500/20 px-2 py-0.5 font-semibold uppercase text-cyan-200">
          {user.role}
        </span>
        <span
          className={`rounded-full px-2 py-0.5 font-semibold uppercase ${
            isPro
              ? "bg-emerald-500/20 text-emerald-200"
              : "bg-slate-800 text-slate-300"
          }`}
        >
          {isPro ? "PRO" : "FREE"}
        </span>
        <span className="text-slate-200">{user.fullName}</span>
        {!isPro && (
          <button
            type="button"
            onClick={() => void openBillingBox()}
            className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 font-semibold text-amber-200 hover:bg-amber-500/25"
          >
            Upgrade to Pro
          </button>
        )}
        <button
          type="button"
          onClick={async () => {
            await fetch("/api/auth/logout", { method: "POST" });
            onAuthChange(null);
          }}
          className="rounded-lg border border-slate-700 px-2 py-0.5 text-slate-300 hover:bg-slate-800"
        >
          Logout
        </button>

        {billingOpen && !isPro && (
          <form
            onSubmit={handleUpgrade}
            className="absolute left-0 top-9 z-30 w-80 space-y-2 rounded-2xl border border-slate-700 bg-slate-900 p-4 shadow-xl"
          >
            <p className="font-semibold text-white">Upgrade to Pro</p>
            {statusMsg && (
              <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] leading-relaxed text-amber-200">
                {statusMsg}
              </p>
            )}
            <select
              name="method"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
            >
              <option value="telebirr">Telebirr</option>
              <option value="cbe">CBE (Commercial Bank of Ethiopia)</option>
            </select>
            <input
              name="senderAccount"
              type="text"
              placeholder="Your phone / bank account number"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
            />
            <input
              type="text"
              value={paymentRef}
              onChange={(e) => setPaymentRef(e.target.value)}
              placeholder="Transaction reference ID"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
            />
            {error && <p className="text-xs text-rose-300">{error}</p>}
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-amber-400 py-1.5 font-semibold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
            >
              {busy ? "Submitting..." : "Submit Payment Proof"}
            </button>
          </form>
        )}
      </div>
    );
  }
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setStatusMsg("");
    setBusy(true);
    try {
      if (mode === "forgot") {
        const res = await fetch("/api/auth/forgot", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          message?: string;
          error?: string;
        };
        if (!res.ok) {
          setError(data.error || "Could not send reset code.");
          return;
        }
        setResetToken("");
        setPassword("");
        setStatusMsg(
          data.message || "Check your email inbox for the reset code."
        );
        setMode("reset");
        return;
      }

      if (mode === "reset") {
        if (!resetToken.trim()) {
          setError("Enter the reset code sent to your email.");
          return;
        }
        const res = await fetch("/api/auth/reset", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token: resetToken.trim(),
            newPassword: password,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          setError(data.error || "Reset code is invalid or expired.");
          return;
        }
        setResetToken("");
        setPassword("");
        setStatusMsg("Password updated. Please sign in.");
        setMode("login");
        return;
      }

      const endpoint =
        mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "register"
            ? { fullName, email, password, role, studentId }
            : { email, password }
        ),
      });
      const data = (await res.json().catch(() => ({}))) as {
        user?: AuthUser;
        error?: string;
      };
      if (!res.ok || !data.user) {
        setError(data.error || "Could not sign in.");
        return;
      }
      onAuthChange(data.user);
      setOpen(false);
      setPassword("");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="relative print:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
      >
        Teacher / Student Login
      </button>

      {open && (
        <form
          onSubmit={handleSubmit}
          className="absolute left-0 top-9 z-30 w-80 space-y-2.5 rounded-2xl border border-slate-700 bg-slate-900 p-4 shadow-xl"
        >
          <div className="flex gap-2 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError("");
                setStatusMsg("");
              }}
              className={`flex-1 rounded-lg border py-1 ${
                mode === "register"
                  ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                  : "border-slate-700 text-slate-400"
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError("");
                setStatusMsg("");
              }}
              className={`flex-1 rounded-lg border py-1 ${
                mode === "login"
                  ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                  : "border-slate-700 text-slate-400"
              }`}
            >
              Sign In
            </button>
          </div>

          {mode === "register" && (
            <>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
              >
                <option value="teacher">Teacher / Instructor</option>
                <option value="student">Student</option>
              </select>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full Name"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
              />
              {role === "student" && (
                <input
                  type="text"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  placeholder="Student ID (e.g., BDU/140219)"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
                />
              )}
            </>
          )}

          {mode !== "reset" && (
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
            />
          )}

          {mode === "reset" && (
            <input
              type="text"
              value={resetToken}
              onChange={(e) => setResetToken(e.target.value)}
              placeholder="Enter reset code from your email"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
            />
          )}

          {mode !== "forgot" && (
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                mode === "reset"
                  ? "New password (min 6 chars)"
                  : "Password (min 6 chars)"
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
            />
          )}

          {statusMsg && (
            <p className="text-xs text-emerald-300">{statusMsg}</p>
          )}
          {error && <p className="text-xs text-rose-300">{error}</p>}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-cyan-500 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
          >
            {busy
              ? "Please wait..."
              : mode === "register"
              ? "Create Account"
              : mode === "forgot"
              ? "Send Reset Code"
              : mode === "reset"
              ? "Set New Password"
              : "Sign In"}
          </button>

          {mode === "login" && (
            <button
              type="button"
              onClick={() => {
                setMode("forgot");
                setError("");
                setStatusMsg("");
              }}
              className="w-full text-center text-xs text-cyan-300 hover:underline"
            >
              Forgot password?
            </button>
          )}
        </form>
      )}
    </div>
  );
}
