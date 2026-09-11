const express = require("express");
const { isReady, sendWhatsAppMessage } = require("./lib/whatsappClient");
const { normalizePhone } = require("./lib/phone");
const {
  issueOtp,
  clearOtp,
  verifyOtp,
  getResendCooldownRemaining,
  OTP_TTL_MS,
} = require("./lib/otp");

const app = express();
app.use(express.json());

const otpMessage = (otp) =>
  `Your verification code is ${otp}. It expires in ${OTP_TTL_MS / 60000} minutes. Do not share this code with anyone.`;

app.get("/api/status", (req, res) => {
  res.json({ whatsappReady: isReady() });
});

app.post("/api/otp/send", async (req, res) => {
  let phone;
  try {
    phone = normalizePhone(req.body.phone);
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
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
    return res.status(502).json({ success: false, message: error.message });
  }

  res.json({ success: true, message: "OTP sent" });
});

app.post("/api/otp/verify", (req, res) => {
  const { phone: rawPhone, otp } = req.body;

  let phone;
  try {
    phone = normalizePhone(rawPhone);
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }

  if (!otp || typeof otp !== "string") {
    return res.status(400).json({ success: false, message: "OTP is required" });
  }

  const result = verifyOtp(phone, otp);
  if (!result.ok) {
    return res.status(400).json({ success: false, verified: false, message: result.reason });
  }

  res.json({ success: true, verified: true });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`OTP API listening on port ${PORT}`);
});
