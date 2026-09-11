# WhatsApp OTP API

A small Express API that sends and verifies one-time passcodes (OTPs) over WhatsApp, for use as a verification step in another application.

WhatsApp connectivity is handled by [Baileys](https://github.com/WhiskeySockets/Baileys), which talks to WhatsApp directly over a WebSocket (no headless browser). This is an **unofficial** integration — it works by linking a real WhatsApp account as a secondary device, not through Meta's official Business Platform. See [Limitations](#limitations) before using this for anything beyond a personal project or prototype.

## Setup

```bash
npm install
npm start
```

On first run, a QR code prints to the terminal. Scan it from **WhatsApp on your phone → Linked Devices → Link a Device**. The session is saved to `.baileys_auth/` so you won't need to scan (or pair) again on subsequent starts (unless you log out from the phone, or `.baileys_auth/` is deleted / doesn't persist across restarts on your host).

If you'd rather not scan a QR — e.g. running on a headless server, or just typing a code is easier than photographing a terminal — set `WHATSAPP_PAIRING_PHONE` to the number you're linking (digits only, with country code, no `+`). On first run the server prints a short pairing code instead of a QR block; enter it under **WhatsApp → Linked Devices → Link a Device → Link with phone number instead**. This is still a one-time manual step on your phone (WhatsApp doesn't allow linking without some action on the device either way), it just replaces the QR image with a code.

### Environment variables

| Variable                  | Default  | Description                                                                 |
| -------------------------- | -------- | ------------------------------------------------------------------------------ |
| `PORT`                     | `3000`   | Port the API listens on.                                                    |
| `WHATSAPP_BUSINESS_NAME`   | _(none)_ | If set, applied as the linked account's WhatsApp profile name on connect.   |
| `WHATSAPP_PAIRING_PHONE`   | _(none)_ | If set, link via phone-number pairing code instead of scanning a QR.       |

## API

### `GET /api/status`

Check whether the WhatsApp connection is up.

```json
{ "whatsappReady": true }
```

### `POST /api/otp/send`

Generate and send a 6-digit OTP to a phone number over WhatsApp.

Request:

```json
{ "phone": "+2348012345678" }
```

Response:

```json
{ "success": true, "message": "OTP sent" }
```

Possible error responses: `400` invalid phone number, `503` WhatsApp not connected, `429` resend requested too soon (60s cooldown), `502` send failed (e.g. number not registered on WhatsApp).

### `POST /api/otp/verify`

Verify an OTP for a phone number.

Request:

```json
{ "phone": "+2348012345678", "otp": "123456" }
```

Response:

```json
{ "success": true, "verified": true }
```

On failure (wrong code, expired, too many attempts, or none requested), responds `400` with `{ "success": false, "verified": false, "message": "..." }`.

### OTP rules

- 6 digits, expires after 5 minutes.
- A new OTP can't be requested for the same number within 60 seconds of the last one.
- Max 5 incorrect verify attempts before the OTP is invalidated and a new one must be requested.
- OTPs are stored in memory only — they don't survive a server restart, and this won't work across multiple server instances without moving the store to something shared (e.g. Redis).

## Limitations

- **Unofficial:** this links a real WhatsApp account via reverse-engineered protocol access, not Meta's supported Business Platform. It can break on WhatsApp protocol changes and the number can be banned under sustained automated use.
- **No masking:** the recipient sees your linked account's phone number. `WHATSAPP_BUSINESS_NAME` sets a profile name but does not hide the number in the chat header.
- **Single connection:** one WhatsApp account per running process; there's no built-in support for running multiple instances against the same number.
- **Incoming messages are ignored:** nothing listens for replies, so customers replying to an OTP message gets no response (by design).

For production use with cost/reliability guarantees and a verified business display name, the supported path is the official [WhatsApp Business Platform](https://developers.facebook.com/docs/whatsapp) (directly or via a provider such as Twilio), using an approved "Authentication" template for OTPs.
