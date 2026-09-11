const makeWASocket = require("@whiskeysockets/baileys").default;
const {
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  DisconnectReason,
} = require("@whiskeysockets/baileys");
const { Boom } = require("@hapi/boom");
const pino = require("pino");
const qrcode = require("qrcode-terminal");

const AUTH_FOLDER = ".baileys_auth";
const BUSINESS_NAME = process.env.WHATSAPP_BUSINESS_NAME;
const PAIRING_PHONE = process.env.WHATSAPP_PAIRING_PHONE;
const logger = pino({ level: "silent" });

let sock = null;
let ready = false;

async function connect() {
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_FOLDER);

  let version;
  try {
    ({ version } = await fetchLatestBaileysVersion());
  } catch (error) {
    console.warn("Could not fetch latest WhatsApp Web version, using bundled default");
  }

  sock = makeWASocket({ version, auth: state, logger });

  sock.ev.on("creds.update", saveCreds);

  if (PAIRING_PHONE && !sock.authState.creds.registered) {
    try {
      const code = await sock.requestPairingCode(PAIRING_PHONE);
      console.log(`WhatsApp pairing code: ${code}`);
      console.log("Enter it on your phone: WhatsApp > Linked Devices > Link a Device > Link with phone number instead");
    } catch (error) {
      console.error("Failed to request pairing code:", error.message);
    }
  }

  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr && !PAIRING_PHONE) {
      qrcode.generate(qr, { small: true });
    }

    if (connection === "open") {
      ready = true;
      console.log("WhatsApp client ready");
      if (BUSINESS_NAME) {
        sock
          .updateProfileName(BUSINESS_NAME)
          .catch((error) => console.error("Failed to update profile name:", error.message));
      }
    }

    if (connection === "close") {
      ready = false;
      const statusCode =
        lastDisconnect?.error instanceof Boom ? lastDisconnect.error.output?.statusCode : undefined;
      const loggedOut = statusCode === DisconnectReason.loggedOut;
      console.log("WhatsApp client disconnected", loggedOut ? "(logged out)" : "(reconnecting...)");
      if (!loggedOut) {
        connect().catch((error) => console.error("Reconnect failed:", error));
      }
    }
  });
}

connect().catch((error) => console.error("WhatsApp connection failed:", error));

function isReady() {
  return ready;
}

async function sendWhatsAppMessage(phone, text) {
  if (!ready || !sock) {
    throw new Error("WhatsApp client is not ready yet");
  }

  const [result] = await sock.onWhatsApp(phone);
  if (!result?.exists) {
    throw new Error("This number is not registered on WhatsApp");
  }

  await sock.sendMessage(result.jid, { text });
}

module.exports = { isReady, sendWhatsAppMessage };
