import { randomInt } from "node:crypto";

const OTP_LENGTH = 6;
const OTP_TTL_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_VERIFY_ATTEMPTS = 5;

interface OtpRecord {
  otp: string;
  expiresAt: number;
  attempts: number;
  lastSentAt: number;
}

export type VerifyResult = { ok: true } | { ok: false; reason: string };

const store = new Map<string, OtpRecord>();

function generateOtp(): string {
  return randomInt(0, 10 ** OTP_LENGTH).toString().padStart(OTP_LENGTH, "0");
}

export function getResendCooldownRemaining(phone: string): number {
  const record = store.get(phone);
  if (!record) return 0;
  const remaining = record.lastSentAt + RESEND_COOLDOWN_MS - Date.now();
  return remaining > 0 ? remaining : 0;
}

export function issueOtp(phone: string): string {
  const otp = generateOtp();
  store.set(phone, {
    otp,
    expiresAt: Date.now() + OTP_TTL_MS,
    attempts: 0,
    lastSentAt: Date.now(),
  });
  return otp;
}

export function clearOtp(phone: string): void {
  store.delete(phone);
}

export function verifyOtp(phone: string, candidate: string): VerifyResult {
  const record = store.get(phone);
  if (!record) {
    return { ok: false, reason: "No OTP was requested for this number" };
  }

  if (Date.now() > record.expiresAt) {
    store.delete(phone);
    return { ok: false, reason: "OTP has expired" };
  }

  if (record.attempts >= MAX_VERIFY_ATTEMPTS) {
    store.delete(phone);
    return { ok: false, reason: "Too many incorrect attempts, request a new OTP" };
  }

  record.attempts += 1;
  if (record.otp !== candidate) {
    return { ok: false, reason: "Incorrect OTP" };
  }

  store.delete(phone);
  return { ok: true };
}

export { OTP_TTL_MS };
