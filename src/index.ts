import express, { type Request, type Response } from "express";
import { isReady, sendWhatsAppMessage } from "./lib/whatsappClient.js";
import { normalizePhone } from "./lib/phone.js";
import {
  issueOtp,
  clearOtp,
  verifyOtp,
  getResendCooldownRemaining,
  OTP_TTL_MS,
} from "./lib/otp.js";

const app = express();
app.use(express.json());

const otpMessage = (otp: string): string =>
  `Your verification code is ${otp}. It expires in ${OTP_TTL_MS / 60000} minutes. Do not share this code with anyone.`;

app.get("/api/status", (_req: Request, res: Response) => {
  res.json({ whatsappReady: isReady() });
});

app.post("/api/otp/send", async (req: Request, res: Response) => {
  let phone: string;
  try {
    phone = normalizePhone(req.body?.phone);
  } catch (error) {
    return res.status(400).json({ success: false, message: (error as Error).message });
  }

  if (!isReady()) {
    return res.status(503).json({ success: false, message: "WhatsApp client is not connected yet" });
  }

  const cooldown = getResendCooldownRemaining(phone);
  if (cooldown > 0) {
    return res.status(429).json({
      success: false,
      message: `Please wait ${Math.ceil(cooldown / 1000)}s before requesting another OTP`,
    });
  }

  const otp = issueOtp(phone);

  try {
    await sendWhatsAppMessage(phone, otpMessage(otp));
  } catch (error) {
    clearOtp(phone);
    return res.status(502).json({ success: false, message: (error as Error).message });
  }

  res.json({ success: true, message: "OTP sent" });
  return;
});

app.post("/api/otp/verify", (req: Request, res: Response) => {
  const { phone: rawPhone, otp } = req.body ?? {};

  let phone: string;
  try {
    phone = normalizePhone(rawPhone);
  } catch (error) {
    return res.status(400).json({ success: false, message: (error as Error).message });
  }

  if (!otp || typeof otp !== "string") {
    return res.status(400).json({ success: false, message: "OTP is required" });
  }

  const result = verifyOtp(phone, otp);
  if (!result.ok) {
    return res.status(400).json({ success: false, verified: false, message: result.reason });
  }

  res.json({ success: true, verified: true });
  return;
});

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => {
  console.log(`OTP API listening on port ${PORT}`);
});
