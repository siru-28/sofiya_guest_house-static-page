const crypto = require("crypto");
const path = require("path");
const express = require("express");
const mysql = require("mysql2/promise");
const cors = require("cors");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const NIGHTLY_RATE = 500;
const MAX_NIGHTS = 365;

app.use(cors());
app.use(express.json({ limit: "32kb" }));
app.use(express.static(path.join(__dirname)));

// XAMPP / MySQL Connection Pool
const db = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "sofiya_guesthouse",
  waitForConnections: true,
  connectionLimit: 10,
});

let schemaReadyPromise = null;

async function ensureSchema() {
  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      await db.execute(`
        CREATE TABLE IF NOT EXISTS bookings (
          id INT AUTO_INCREMENT PRIMARY KEY,
          ref_number VARCHAR(32) NOT NULL UNIQUE,
          guest_name VARCHAR(100) NOT NULL,
          guest_phone VARCHAR(30) NOT NULL,
          guest_notes TEXT NULL,
          check_in DATE NOT NULL,
          check_out DATE NOT NULL,
          guests INT NOT NULL DEFAULT 1,
          nights INT NOT NULL,
          nightly_rate INT NOT NULL,
          total_amount INT NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);

      const [cols] = await db.execute(
        `SELECT COLUMN_NAME
         FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME = 'bookings'
           AND COLUMN_NAME = 'guest_notes'`
      );

      if (cols.length === 0) {
        await db.execute(
          `ALTER TABLE bookings ADD COLUMN guest_notes TEXT NULL AFTER guest_phone`
        );
      }
    })().catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });
  }
  return schemaReadyPromise;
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

function getTodayUtcMidnight() {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

function isValidPhone(rawPhone) {
  if (typeof rawPhone !== "string") return false;
  const cleaned = rawPhone.replace(/[\s()-]/g, "");
  return /^(?:\+?251[79]\d{8}|0[79]\d{8}|\+\d{8,15})$/.test(cleaned);
}

app.get("/api/health", async (_req, res) => {
  try {
    await db.query("SELECT 1");
    res.json({ ok: true, database: "connected" });
  } catch (err) {
    console.error("Healthcheck DB error:", err.message);
    res.status(503).json({ ok: false, database: "disconnected" });
  }
});

app.post("/api/bookings", async (req, res) => {
  try {
    const { guestName, guestPhone, guestNotes, checkIn, checkOut, guests } =
      req.body || {};

    const cleanName = typeof guestName === "string" ? guestName.trim() : "";
    const cleanPhone = typeof guestPhone === "string" ? guestPhone.trim() : "";
    const cleanNotes =
      typeof guestNotes === "string" ? guestNotes.trim().slice(0, 400) : "";

    if (cleanName.length < 2 || cleanName.length > 100) {
      return res
        .status(400)
        .json({ error: "Please enter a valid full name (2–100 characters)." });
    }

    if (!isValidPhone(cleanPhone) || cleanPhone.length > 25) {
      return res
        .status(400)
        .json({ error: "Please enter a valid phone number." });
    }

    const inDate = parseIsoDateStrict(checkIn);
    const outDate = parseIsoDateStrict(checkOut);
    const today = getTodayUtcMidnight();

    if (!inDate || !outDate) {
      return res
        .status(400)
        .json({ error: "Please provide valid check-in and check-out dates." });
    }

    if (inDate < today) {
      return res
        .status(400)
        .json({ error: "Check-in date cannot be in the past." });
    }

    const nights = Math.round((outDate - inDate) / (1000 * 60 * 60 * 24));
    if (nights <= 0 || nights > MAX_NIGHTS) {
      return res.status(400).json({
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

    await ensureSchema();

    const sql = `
      INSERT INTO bookings
        (ref_number, guest_name, guest_phone, guest_notes, check_in, check_out, guests, nights, nightly_rate, total_amount)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    await db.execute(sql, [
      refNumber,
      cleanName,
      cleanPhone,
      cleanNotes || null,
      checkIn,
      checkOut,
      guestCount,
      nights,
      NIGHTLY_RATE,
      totalAmount,
    ]);

    res.status(201).json({
      message: "Booking confirmed successfully.",
      refNumber,
      nights,
      totalAmount,
    });
  } catch (err) {
    console.error("Error saving booking:", err);
    res.status(500).json({
      error: "Server error while saving your booking. Please call 0928 71 70 87.",
    });
  }
});

app.listen(PORT, () => {
  console.log(`Sofiya Guest House server running at http://localhost:${PORT}`);
});
