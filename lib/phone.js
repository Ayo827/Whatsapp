const { parsePhoneNumberFromString } = require("libphonenumber-js");

function normalizePhone(raw) {
  if (typeof raw !== "string") {
    throw new Error("Phone number is required");
  }

  const phoneNumber = parsePhoneNumberFromString(raw.trim());
  if (!phoneNumber || !phoneNumber.isValid()) {
    throw new Error("Enter a valid phone number in international format, e.g. +2348012345678");
  }

  return phoneNumber.number.slice(1); // E.164 minus the leading "+", for the WhatsApp JID
}

module.exports = { normalizePhone };
