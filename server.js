const crypto = require("crypto");
const path = require("path");
const express = require("express");
const mysql = require("mysql2/promise");
const cors = require("cors");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const NIGHTLY_RATE = 500;
const MAX_NIGHTS = 365;
const TOTAL_ROOMS = Number(process.env.TOTAL_ROOMS) || 12;

const ADMIN_USERNAME = process.env.ADMIN_USERNAME || "admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "sofiya@2026";
const TOKEN_SECRET =
  process.env.ADMIN_TOKEN_SECRET ||
  crypto.createHash("sha256").update(`sofiya-${ADMIN_PASSWORD}`).digest("hex");

const ALLOWED_STATUSES = [
  "pending",
  "confirmed",
  "checked_in",
  "checked_out",
  "cancelled",
];
const ALLOWED_PAYMENTS = ["unpaid", "paid_cash", "paid_telebirr", "paid_chapa"];
const CHAPA_SECRET_KEY = (process.env.CHAPA_SECRET_KEY || "").trim();

app.use(cors());
app.use(express.json({ limit: "32kb" }));
app.use(express.static(path.join(__dirname)));

// XAMPP / Cloud MySQL Connection Pool
const db = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 3306,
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
          status ENUM('pending', 'confirmed', 'checked_in', 'checked_out', 'cancelled') NOT NULL DEFAULT 'pending',
          payment_status ENUM('unpaid', 'paid_cash', 'paid_telebirr', 'paid_chapa') NOT NULL DEFAULT 'unpaid',
          payment_ref VARCHAR(64) NULL,
          room_number VARCHAR(20) NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
      `);

      const [cols] = await db.execute(
        `SELECT COLUMN_NAME
         FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME = 'bookings'`
      );
      const existing = new Set(cols.map((c) => c.COLUMN_NAME));

      if (!existing.has("guest_notes")) {
        await db.execute(
          `ALTER TABLE bookings ADD COLUMN guest_notes TEXT NULL AFTER guest_phone`
        );
      }
      if (!existing.has("status")) {
        await db.execute(
          `ALTER TABLE bookings ADD COLUMN status ENUM('pending', 'confirmed', 'checked_in', 'checked_out', 'cancelled') NOT NULL DEFAULT 'pending' AFTER total_amount`
        );
      }
      if (!existing.has("payment_status")) {
        await db.execute(
          `ALTER TABLE bookings ADD COLUMN payment_status ENUM('unpaid', 'paid_cash', 'paid_telebirr', 'paid_chapa') NOT NULL DEFAULT 'unpaid' AFTER status`
        );
      }
      if (!existing.has("payment_ref")) {
        await db.execute(
          `ALTER TABLE bookings ADD COLUMN payment_ref VARCHAR(64) NULL AFTER payment_status`
        );
      }
      if (!existing.has("room_number")) {
        await db.execute(
          `ALTER TABLE bookings ADD COLUMN room_number VARCHAR(20) NULL AFTER payment_status`
        );
      }
      if (!existing.has("updated_at")) {
        await db.execute(
          `ALTER TABLE bookings ADD COLUMN updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`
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

function signAdminToken(username) {
  const payload = Buffer.from(
    JSON.stringify({
      sub: username,
      exp: Date.now() + 1000 * 60 * 60 * 24, // 24h
    })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", TOKEN_SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifyAdminToken(token) {
  if (typeof token !== "string" || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expectedSig = crypto
    .createHmac("sha256", TOKEN_SECRET)
    .update(payload)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch (_err) {
    return null;
  }
}

function requireAdminAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const claims = verifyAdminToken(token);
  if (!claims) {
    return res.status(401).json({ error: "Unauthorized. Please log in." });
  }
  req.adminUser = claims.sub;
  next();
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

// Public booking creation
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

// ==========================================
// Chapa Online Payment Endpoints (Telebirr / Banks)
// ==========================================
app.post("/api/payments/chapa/init", async (req, res) => {
  if (!CHAPA_SECRET_KEY) {
    return res.status(503).json({
      error:
        "Online payment (Chapa) is not configured yet. Please select 'Pay on Arrival' or set CHAPA_SECRET_KEY.",
    });
  }

  try {
    const {
      guestName,
      guestPhone,
      guestNotes,
      guestEmail,
      checkIn,
      checkOut,
      guests,
    } = req.body || {};

    const cleanName = typeof guestName === "string" ? guestName.trim() : "";
    const cleanPhone = typeof guestPhone === "string" ? guestPhone.trim() : "";
    const cleanNotes =
      typeof guestNotes === "string" ? guestNotes.trim().slice(0, 400) : "";
    const cleanEmail =
      typeof guestEmail === "string" && guestEmail.trim()
        ? guestEmail.trim()
        : "booking@sofiyaguesthouse.et";

    if (cleanName.length < 2 || !isValidPhone(cleanPhone)) {
      return res
        .status(400)
        .json({ error: "Please provide a valid name and phone number." });
    }

    const inDate = parseIsoDateStrict(checkIn);
    const outDate = parseIsoDateStrict(checkOut);
    if (!inDate || !outDate || inDate < getTodayUtcMidnight()) {
      return res
        .status(400)
        .json({ error: "Please provide valid check-in and check-out dates." });
    }

    const nights = Math.round((outDate - inDate) / (1000 * 60 * 60 * 24));
    if (nights <= 0 || nights > MAX_NIGHTS) {
      return res.status(400).json({ error: "Invalid stay duration." });
    }

    const guestCount = Number(guests) === 2 ? 2 : 1;
    const totalAmount = nights * NIGHTLY_RATE;
    const txRef = generateRefNumber();
    const [firstName, ...rest] = cleanName.split(/\s+/);
    const lastName = rest.join(" ") || "Guest";

    await ensureSchema();
    await db.execute(
      `INSERT INTO bookings
        (ref_number, guest_name, guest_phone, guest_notes, check_in, check_out, guests, nights, nightly_rate, total_amount, status, payment_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'unpaid')`,
      [
        txRef,
        cleanName,
        cleanPhone,
        cleanNotes || null,
        checkIn,
        checkOut,
        guestCount,
        nights,
        NIGHTLY_RATE,
        totalAmount,
      ]
    );

    const origin =
      req.headers.origin || `${req.protocol}://${req.get("host")}`;
    const chapaResp = await fetch(
      "https://api.chapa.co/v1/transaction/initialize",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${CHAPA_SECRET_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: String(totalAmount),
          currency: "ETB",
          email: cleanEmail,
          first_name: firstName,
          last_name: lastName,
          phone_number: cleanPhone.replace(/[\s()-]/g, ""),
          tx_ref: txRef,
          callback_url: `${origin}/api/payments/chapa/verify?tx_ref=${encodeURIComponent(txRef)}`,
          return_url: `${origin}/confirmation.html?tx_ref=${encodeURIComponent(txRef)}&payment=chapa`,
          customization: {
            title: "Sofiya Guest House",
            description: `${nights} night(s) for ${guestCount} guest(s) in Tora Town`,
          },
        }),
      }
    );

    const data = await chapaResp.json().catch(() => ({}));
    if (!chapaResp.ok || data.status !== "success" || !data.data?.checkout_url) {
      return res.status(502).json({
        error: data.message || "Could not start Chapa payment right now.",
      });
    }

    res.status(201).json({
      txRef,
      nights,
      totalAmount,
      checkoutUrl: data.data.checkout_url,
    });
  } catch (err) {
    console.error("Chapa init error:", err);
    res.status(500).json({ error: "Server error initializing payment." });
  }
});

app.get("/api/payments/chapa/verify", async (req, res) => {
  const txRef = typeof req.query.tx_ref === "string" ? req.query.tx_ref.trim() : "";
  if (!txRef || !/^SG-TORA-[A-Z0-9]{4,16}$/i.test(txRef)) {
    return res.status(400).json({ error: "Invalid transaction reference." });
  }
  if (!CHAPA_SECRET_KEY) {
    return res.status(503).json({ error: "Chapa is not configured." });
  }

  try {
    const verifyResp = await fetch(
      `https://api.chapa.co/v1/transaction/verify/${encodeURIComponent(txRef)}`,
      { headers: { Authorization: `Bearer ${CHAPA_SECRET_KEY}` } }
    );
    const result = await verifyResp.json().catch(() => ({}));
    const tx = result.data || {};
    const verified =
      verifyResp.ok &&
      result.status === "success" &&
      tx.status === "success" &&
      tx.currency === "ETB";

    if (verified) {
      await ensureSchema();
      await db.execute(
        `UPDATE bookings
         SET status = 'confirmed', payment_status = 'paid_chapa', payment_ref = ?
         WHERE ref_number = ?`,
        [tx.reference || txRef, txRef]
      );
    }

    res.json({
      verified,
      status: tx.status || "pending",
      txRef,
      amount: Number(tx.amount || 0),
      currency: tx.currency || "ETB",
      method: tx.method || "Chapa",
      reference: tx.reference || txRef,
    });
  } catch (err) {
    console.error("Chapa verify error:", err);
    res.status(502).json({ verified: false, error: "Verification failed." });
  }
});

// ==========================================
// Admin Authentication & Management APIs
// ==========================================
app.post("/api/admin/login", (req, res) => {
  const { username, password } = req.body || {};
  if (
    typeof username !== "string" ||
    typeof password !== "string" ||
    username.trim() !== ADMIN_USERNAME ||
    password !== ADMIN_PASSWORD
  ) {
    return res.status(401).json({ error: "Invalid username or password." });
  }

  const token = signAdminToken(ADMIN_USERNAME);
  res.json({
    token,
    user: { username: ADMIN_USERNAME },
    totalRooms: TOTAL_ROOMS,
  });
});

app.get("/api/admin/bookings", requireAdminAuth, async (req, res) => {
  try {
    await ensureSchema();

    const statusFilter =
      typeof req.query.status === "string" ? req.query.status.trim() : "all";
    const search =
      typeof req.query.q === "string" ? req.query.q.trim() : "";

    const where = [];
    const params = [];

    if (statusFilter !== "all" && ALLOWED_STATUSES.includes(statusFilter)) {
      where.push("status = ?");
      params.push(statusFilter);
    }

    if (search) {
      where.push(
        "(ref_number LIKE ? OR guest_name LIKE ? OR guest_phone LIKE ? OR room_number LIKE ?)"
      );
      const pattern = `%${search}%`;
      params.push(pattern, pattern, pattern, pattern);
    }

    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const [rows] = await db.execute(
      `SELECT
         id,
         ref_number AS refNumber,
         guest_name AS guestName,
         guest_phone AS guestPhone,
         guest_notes AS guestNotes,
         DATE_FORMAT(check_in, '%Y-%m-%d') AS checkIn,
         DATE_FORMAT(check_out, '%Y-%m-%d') AS checkOut,
         guests,
         nights,
         nightly_rate AS nightlyRate,
         total_amount AS totalAmount,
         status,
         payment_status AS paymentStatus,
         room_number AS roomNumber,
         created_at AS createdAt
       FROM bookings
       ${whereSql}
       ORDER BY created_at DESC`,
      params
    );

    const [statsRows] = await db.execute(`
      SELECT
        COUNT(*) AS totalBookings,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pendingCount,
        SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END) AS confirmedCount,
        SUM(CASE WHEN status = 'checked_in' THEN 1 ELSE 0 END) AS checkedInCount,
        SUM(CASE WHEN status != 'cancelled' AND payment_status != 'unpaid' THEN total_amount ELSE 0 END) AS paidRevenue,
        SUM(CASE WHEN status != 'cancelled' AND payment_status = 'unpaid' THEN total_amount ELSE 0 END) AS unpaidRevenue
      FROM bookings
    `);

    const stats = statsRows[0] || {};

    res.json({
      bookings: rows,
      stats: {
        totalBookings: Number(stats.totalBookings || 0),
        pendingCount: Number(stats.pendingCount || 0),
        confirmedCount: Number(stats.confirmedCount || 0),
        checkedInCount: Number(stats.checkedInCount || 0),
        availableRooms: Math.max(
          0,
          TOTAL_ROOMS - Number(stats.checkedInCount || 0)
        ),
        totalRooms: TOTAL_ROOMS,
        paidRevenue: Number(stats.paidRevenue || 0),
        unpaidRevenue: Number(stats.unpaidRevenue || 0),
      },
    });
  } catch (err) {
    console.error("Error listing bookings:", err);
    const isConnErr =
      err &&
      (err.code === "ECONNREFUSED" ||
        err.code === "ER_BAD_DB_ERROR" ||
        err.code === "ETIMEDOUT");
    res.status(isConnErr ? 503 : 500).json({
      error: isConnErr
        ? "Database is disconnected. Please start MySQL (XAMPP) and refresh."
        : "Failed to load bookings from database.",
    });
  }
});

// Walk-in booking created from Admin Dashboard
app.post("/api/admin/bookings", requireAdminAuth, async (req, res) => {
  try {
    await ensureSchema();
    const {
      guestName,
      guestPhone,
      guestNotes,
      checkIn,
      checkOut,
      guests,
      status,
      paymentStatus,
      roomNumber,
    } = req.body || {};

    const cleanName = typeof guestName === "string" ? guestName.trim() : "";
    const cleanPhone = typeof guestPhone === "string" ? guestPhone.trim() : "";
    const cleanNotes =
      typeof guestNotes === "string" ? guestNotes.trim().slice(0, 400) : "";
    const cleanRoom =
      typeof roomNumber === "string" ? roomNumber.trim().slice(0, 20) : "";

    if (cleanName.length < 2 || cleanName.length > 100) {
      return res.status(400).json({ error: "Valid guest name is required." });
    }
    if (!isValidPhone(cleanPhone)) {
      return res.status(400).json({ error: "Valid phone number is required." });
    }

    const inDate = parseIsoDateStrict(checkIn);
    const outDate = parseIsoDateStrict(checkOut);
    if (!inDate || !outDate || outDate <= inDate) {
      return res
        .status(400)
        .json({ error: "Check-out date must be after check-in date." });
    }

    const nights = Math.round((outDate - inDate) / (1000 * 60 * 60 * 24));
    const parsedGuests = Number(guests);
    const guestCount =
      Number.isInteger(parsedGuests) && parsedGuests >= 1 && parsedGuests <= 2
        ? parsedGuests
        : 1;
    const totalAmount = nights * NIGHTLY_RATE;
    const refNumber = generateRefNumber();
    const finalStatus = ALLOWED_STATUSES.includes(status)
      ? status
      : "confirmed";
    const finalPayment = ALLOWED_PAYMENTS.includes(paymentStatus)
      ? paymentStatus
      : "unpaid";

    await db.execute(
      `INSERT INTO bookings
        (ref_number, guest_name, guest_phone, guest_notes, check_in, check_out, guests, nights, nightly_rate, total_amount, status, payment_status, room_number)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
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
        finalStatus,
        finalPayment,
        cleanRoom || null,
      ]
    );

    res.status(201).json({
      message: "Walk-in booking created.",
      refNumber,
      nights,
      totalAmount,
    });
  } catch (err) {
    console.error("Error creating admin booking:", err);
    res.status(500).json({ error: "Failed to create booking." });
  }
});

app.patch("/api/admin/bookings/:id", requireAdminAuth, async (req, res) => {
  try {
    await ensureSchema();
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Invalid booking ID." });
    }

    const { status, paymentStatus, roomNumber, guestNotes } = req.body || {};
    const updates = [];
    const params = [];

    if (status !== undefined) {
      if (!ALLOWED_STATUSES.includes(status)) {
        return res.status(400).json({ error: "Invalid booking status." });
      }
      updates.push("status = ?");
      params.push(status);
    }

    if (paymentStatus !== undefined) {
      if (!ALLOWED_PAYMENTS.includes(paymentStatus)) {
        return res.status(400).json({ error: "Invalid payment status." });
      }
      updates.push("payment_status = ?");
      params.push(paymentStatus);
    }

    if (roomNumber !== undefined) {
      const cleanRoom =
        typeof roomNumber === "string" ? roomNumber.trim().slice(0, 20) : "";
      updates.push("room_number = ?");
      params.push(cleanRoom || null);
    }

    if (guestNotes !== undefined) {
      const cleanNotes =
        typeof guestNotes === "string" ? guestNotes.trim().slice(0, 400) : "";
      updates.push("guest_notes = ?");
      params.push(cleanNotes || null);
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: "No valid fields provided." });
    }

    params.push(id);
    const [result] = await db.execute(
      `UPDATE bookings SET ${updates.join(", ")} WHERE id = ?`,
      params
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Booking not found." });
    }

    res.json({ message: "Booking updated successfully." });
  } catch (err) {
    console.error("Error updating booking:", err);
    res.status(500).json({ error: "Failed to update booking." });
  }
});

app.delete("/api/admin/bookings/:id", requireAdminAuth, async (req, res) => {
  try {
    await ensureSchema();
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Invalid booking ID." });
    }

    const [result] = await db.execute("DELETE FROM bookings WHERE id = ?", [
      id,
    ]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Booking not found." });
    }

    res.json({ message: "Booking deleted." });
  } catch (err) {
    console.error("Error deleting booking:", err);
    res.status(500).json({ error: "Failed to delete booking." });
  }
});

app.listen(PORT, () => {
  console.log(`Sofiya Guest House server running at http://localhost:${PORT}`);
});
