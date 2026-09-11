import makeWASocket, {
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  DisconnectReason,
  type WASocket,
} from "@whiskeysockets/baileys";
import { Boom } from "@hapi/boom";
import pino from "pino";
import qrcodeTerminal from "qrcode-terminal";

const AUTH_FOLDER = ".baileys_auth";
const BUSINESS_NAME = process.env.WHATSAPP_BUSINESS_NAME;
const PAIRING_PHONE = process.env.WHATSAPP_PAIRING_PHONE;
const logger = pino({ level: "silent" });

let sock: WASocket | null = null;
let ready = false;

async function connect(): Promise<void> {
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_FOLDER);

  const versionInfo = await fetchLatestBaileysVersion().catch(() => null);
  if (!versionInfo) {
    console.warn("Could not fetch latest WhatsApp Web version, using bundled default");
  }

  const currentSock = makeWASocket({ version: versionInfo?.version, auth: state, logger });
  sock = currentSock;

  currentSock.ev.on("creds.update", saveCreds);

  if (PAIRING_PHONE && !currentSock.authState.creds.registered) {
    try {
      const code = await currentSock.requestPairingCode(PAIRING_PHONE);
      console.log(`WhatsApp pairing code: ${code}`);
      console.log("Enter it on your phone: WhatsApp > Linked Devices > Link a Device > Link with phone number instead");
    } catch (error) {
      console.error("Failed to request pairing code:", (error as Error).message);
    }
  }

  currentSock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr && !PAIRING_PHONE) {
      qrcodeTerminal.generate(qr, { small: true });
    }

    if (connection === "open") {
      ready = true;
      console.log("WhatsApp client ready");
      if (BUSINESS_NAME) {
        currentSock
          .updateProfileName(BUSINESS_NAME)
          .catch((error: Error) => console.error("Failed to update profile name:", error.message));
      }
    }

    if (connection === "close") {
      ready = false;
      const statusCode =
        lastDisconnect?.error instanceof Boom ? lastDisconnect.error.output?.statusCode : undefined;
      const loggedOut = statusCode === DisconnectReason.loggedOut;
      console.log("WhatsApp client disconnected", loggedOut ? "(logged out)" : "(reconnecting...)");
      if (!loggedOut) {
        connect().catch((error) => console.error("Reconnect failed:", (error as Error).message));
      }
    }
  });
}

connect().catch((error) => console.error("WhatsApp connection failed:", (error as Error).message));

export function isReady(): boolean {
  return ready;
}

export async function sendWhatsAppMessage(phone: string, text: string): Promise<void> {
  if (!ready || !sock) {
    throw new Error("WhatsApp client is not ready yet");
  }

  const results = await sock.onWhatsApp(phone);
  const result = results?.[0];
  if (!result?.exists) {
    throw new Error("This number is not registered on WhatsApp");
  }

  await sock.sendMessage(result.jid, { text });
}
