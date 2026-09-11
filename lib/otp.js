const crypto = require("crypto");

const OTP_LENGTH = 6;
const OTP_TTL_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_VERIFY_ATTEMPTS = 5;

const store = new Map();

function generateOtp() {
  return crypto
    .randomInt(0, 10 ** OTP_LENGTH)
    .toString()
    .padStart(OTP_LENGTH, "0");
}

function getResendCooldownRemaining(phone) {
  const record = store.get(phone);
  if (!record) return 0;
  const remaining = record.lastSentAt + RESEND_COOLDOWN_MS - Date.now();
  return remaining > 0 ? remaining : 0;
}

function issueOtp(phone) {
  const otp = generateOtp();
  store.set(phone, {
    otp,
    expiresAt: Date.now() + OTP_TTL_MS,
    attempts: 0,
    lastSentAt: Date.now(),
  });
  return otp;
}

function clearOtp(phone) {
  store.delete(phone);
}

function verifyOtp(phone, candidate) {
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

module.exports = {
  issueOtp,
  clearOtp,
  verifyOtp,
  getResendCooldownRemaining,
  OTP_TTL_MS,
};
