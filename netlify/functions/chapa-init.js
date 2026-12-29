const crypto = require("crypto");
const dns = require("dns");
const https = require("https");

if (typeof dns.setDefaultResultOrder === "function") {
  dns.setDefaultResultOrder("ipv4first");
}

const NIGHTLY_RATE = 500;
const MAX_NIGHTS = 365;

function jsonResponse(statusCode, payload) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload),
  };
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

function httpsJsonRequest(hostname, path, method, headers, payload) {
  return new Promise((resolve, reject) => {
    const body = payload ? Buffer.from(JSON.stringify(payload), "utf8") : null;
    const req = https.request(
      {
        hostname,
        port: 443,
        path,
        method,
        family: 4,
        timeout: 9000,
        headers: {
          ...headers,
          ...(body
            ? {
                "Content-Type": "application/json",
                "Content-Length": body.length,
              }
            : {}),
        },
      },
      (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => {
          resolve({
            statusCode: res.statusCode || 0,
            body: Buffer.concat(chunks).toString("utf8"),
          });
        });
      }
    );

    req.on("timeout", () => req.destroy(new Error("Request timed out")));
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return jsonResponse(405, { error: "Method not allowed." });
  }

  const secretKey = (process.env.CHAPA_SECRET_KEY || "").trim();
  if (!secretKey) {
    return jsonResponse(503, {
      error:
        "Online payment (Chapa) is not configured yet. Please select 'Pay on Arrival' or add CHAPA_SECRET_KEY in Netlify Environment Variables.",
    });
  }

  let body;
  try {
    body = JSON.parse(event.body || "{}");
  } catch (_err) {
    return jsonResponse(400, { error: "Invalid request payload." });
  }

  const { guestName, guestPhone, guestEmail, checkIn, checkOut, guests } = body;

  const cleanName = typeof guestName === "string" ? guestName.trim() : "";
  const cleanPhone = typeof guestPhone === "string" ? guestPhone.trim() : "";
  const cleanEmail =
    typeof guestEmail === "string" && guestEmail.trim()
      ? guestEmail.trim()
      : "booking@sofiyaguesthouse.et";

  if (cleanName.length < 2 || cleanName.length > 100) {
    return jsonResponse(400, {
      error: "Please enter a valid full name (2–100 characters).",
    });
  }

  if (!isValidPhone(cleanPhone)) {
    return jsonResponse(400, { error: "Please enter a valid phone number." });
  }

  const inDate = parseIsoDateStrict(checkIn);
  const outDate = parseIsoDateStrict(checkOut);
  const today = getEthiopiaTodayUtcMidnight();

  if (!inDate || !outDate || inDate < today) {
    return jsonResponse(400, {
      error: "Please provide valid check-in and check-out dates.",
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

  // Always compute amount server-side
  const totalAmount = nights * NIGHTLY_RATE;
  const txRef = `SG-TORA-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

  const [firstName, ...rest] = cleanName.split(/\s+/);
  const lastName = rest.join(" ") || "Guest";

  const origin =
    event.headers.origin ||
    (event.headers.host ? `https://${event.headers.host}` : "https://sofiyaguesthouse.netlify.app");

  const returnUrl = `${origin}/confirmation.html?tx_ref=${encodeURIComponent(txRef)}&payment=chapa`;
  const callbackUrl = `${origin}/.netlify/functions/chapa-verify?tx_ref=${encodeURIComponent(txRef)}`;

  try {
    const chapaRes = await httpsJsonRequest(
      "api.chapa.co",
      "/v1/transaction/initialize",
      "POST",
      { Authorization: `Bearer ${secretKey}` },
      {
        amount: String(totalAmount),
        currency: "ETB",
        email: cleanEmail,
        first_name: firstName,
        last_name: lastName,
        phone_number: cleanPhone.replace(/[\s()-]/g, ""),
        tx_ref: txRef,
        callback_url: callbackUrl,
        return_url: returnUrl,
        customization: {
          title: "Sofiya Guest House",
          description: `${nights} night(s) for ${guestCount} guest(s) in Tora Town`,
        },
      }
    );

    const data = JSON.parse(chapaRes.body || "{}");
    if (
      chapaRes.statusCode < 200 ||
      chapaRes.statusCode >= 300 ||
      data.status !== "success" ||
      !data.data?.checkout_url
    ) {
      console.error("Chapa init error:", chapaRes.statusCode, chapaRes.body);
      return jsonResponse(502, {
        error:
          data.message ||
          "Could not start Chapa checkout right now. Please try 'Pay on Arrival'.",
      });
    }

    return jsonResponse(201, {
      txRef,
      nights,
      totalAmount,
      checkoutUrl: data.data.checkout_url,
    });
  } catch (err) {
    console.error("Chapa initialize failure:", err);
    return jsonResponse(502, {
      error: "Payment service is temporarily unavailable. Please try 'Pay on Arrival'.",
    });
  }
};
