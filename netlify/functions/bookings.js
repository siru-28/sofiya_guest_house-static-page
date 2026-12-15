const crypto = require("crypto");

const NIGHTLY_RATE = 500;
const MAX_NIGHTS = 365;

function jsonResponse(statusCode, payload) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
    },
    body: JSON.stringify(payload),
  };
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function generateRefNumber() {
  const code = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `SG-TORA-${code}`;
}

function parseIsoDateStrict(str) {
  if (typeof str !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return null;
  }
  const [y, m, d] = str.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  if (
    utc.getUTCFullYear() !== y ||
    utc.getUTCMonth() !== m - 1 ||
    utc.getUTCDate() !== d
  ) {
    return null;
  }
  return utc;
}

function getEthiopiaTodayUtcMidnight() {
  // Ethiopia is UTC+3 year-round; shift before reading UTC calendar date
  const eatNow = new Date(Date.now() + 3 * 60 * 60 * 1000);
  return new Date(
    Date.UTC(eatNow.getUTCFullYear(), eatNow.getUTCMonth(), eatNow.getUTCDate())
  );
}

function isValidPhone(rawPhone) {
  if (typeof rawPhone !== "string") return false;
  const cleaned = rawPhone.replace(/[\s()-]/g, "");
  return /^(?:\+?251[79]\d{8}|0[79]\d{8}|\+\d{8,15})$/.test(cleaned);
}

async function sendTelegramNotification(botToken, chatIds, booking) {
  const lines = [
    `🏨 <b>New Room Booking — Sofiya Guest House</b>`,
    ``,
    `📌 <b>Ref:</b> <code>${escapeHtml(booking.refNumber)}</code>`,
    `👤 <b>Guest:</b> ${escapeHtml(booking.guestName)}`,
    `📞 <b>Phone:</b> ${escapeHtml(booking.guestPhone)}`,
    `📅 <b>Check-in:</b> ${escapeHtml(booking.checkIn)} (14:00)`,
    `📅 <b>Check-out:</b> ${escapeHtml(booking.checkOut)} (11:00)`,
    `🌙 <b>Stay:</b> ${booking.nights} ${booking.nights === 1 ? "Night" : "Nights"} · ${booking.guests} ${booking.guests === 1 ? "Guest" : "Guests"}`,
    `💰 <b>Total Due:</b> ${booking.totalAmount.toLocaleString("en-US")} ETB (Pay on Arrival)`,
  ];

  if (booking.guestNotes) {
    lines.push(`📝 <b>Notes:</b> ${escapeHtml(booking.guestNotes)}`);
  }

  const text = lines.join("\n");
  const endpoint = `https://api.telegram.org/bot${botToken}/sendMessage`;

  for (const chatId of chatIds) {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    });

    if (!res.ok) {
      const bodyText = await res.text().catch(() => "");
      throw new Error(`Telegram API error (${res.status}): ${bodyText}`);
    }
  }
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return jsonResponse(405, { error: "Method not allowed." });
  }

  let body;
  try {
    body = JSON.parse(event.body || "{}");
  } catch (_err) {
    return jsonResponse(400, { error: "Invalid request payload." });
  }

  const { guestName, guestPhone, guestNotes, checkIn, checkOut, guests } = body;

  const cleanName = typeof guestName === "string" ? guestName.trim() : "";
  const cleanPhone = typeof guestPhone === "string" ? guestPhone.trim() : "";
  const cleanNotes =
    typeof guestNotes === "string" ? guestNotes.trim().slice(0, 400) : "";

  if (cleanName.length < 2 || cleanName.length > 100) {
    return jsonResponse(400, {
      error: "Please enter a valid full name (2–100 characters).",
    });
  }

  if (!isValidPhone(cleanPhone) || cleanPhone.length > 25) {
    return jsonResponse(400, {
      error: "Please enter a valid phone number.",
    });
  }

  const inDate = parseIsoDateStrict(checkIn);
  const outDate = parseIsoDateStrict(checkOut);
  const today = getEthiopiaTodayUtcMidnight();

  if (!inDate || !outDate) {
    return jsonResponse(400, {
      error: "Please provide valid check-in and check-out dates.",
    });
  }

  if (inDate < today) {
    return jsonResponse(400, {
      error: "Check-in date cannot be in the past.",
    });
  }

  const nights = Math.round((outDate - inDate) / (1000 * 60 * 60 * 24));
  if (nights <= 0 || nights > MAX_NIGHTS) {
    return jsonResponse(400, {
      error: `Check-out date must be 1 to ${MAX_NIGHTS} nights after check-in.`,
    });
  }

  const parsedGuests = Number(guests);
  const guestCount =
    Number.isInteger(parsedGuests) && parsedGuests >= 1 && parsedGuests <= 2
      ? parsedGuests
      : 1;

  const totalAmount = nights * NIGHTLY_RATE;
  const refNumber = generateRefNumber();

  const botToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
  const rawChatIds = (process.env.TELEGRAM_CHAT_ID || "").trim();
  const chatIds = rawChatIds
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

  if (!botToken || chatIds.length === 0) {
    console.error(
      "Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID environment variables."
    );
    return jsonResponse(503, {
      error:
        "Online notifications are not configured yet. Please call 0928 71 70 87 or book via WhatsApp.",
    });
  }

  try {
    await sendTelegramNotification(botToken, chatIds, {
      refNumber,
      guestName: cleanName,
      guestPhone: cleanPhone,
      guestNotes: cleanNotes,
      checkIn,
      checkOut,
      guests: guestCount,
      nights,
      totalAmount,
    });

    return jsonResponse(201, {
      message: "Booking confirmed successfully.",
      refNumber,
      nights,
      totalAmount,
    });
  } catch (err) {
    console.error("Failed to send booking notification:", err);
    return jsonResponse(502, {
      error:
        "Could not deliver booking notification right now. Please call 0928 71 70 87 or book via WhatsApp.",
    });
  }
};
