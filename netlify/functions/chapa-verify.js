const dns = require("dns");
const https = require("https");

if (typeof dns.setDefaultResultOrder === "function") {
  dns.setDefaultResultOrder("ipv4first");
}

function jsonResponse(statusCode, payload) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json; charset=utf-8" },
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

function httpsGetJson(hostname, path, headers) {
  return new Promise((resolve, reject) => {
    const req = https.request(
      { hostname, port: 443, path, method: "GET", family: 4, timeout: 9000, headers },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () =>
          resolve({
            statusCode: res.statusCode || 0,
            body: Buffer.concat(chunks).toString("utf8"),
          })
        );
      }
    );
    req.on("timeout", () => req.destroy(new Error("Request timed out")));
    req.on("error", reject);
    req.end();
  });
}

function postTelegram(botToken, chatIds, text) {
  const data = Buffer.from(
    JSON.stringify({
      text,
      parse_mode: "HTML",
      disable_web_page_preview: true,
    }),
    "utf8"
  );

  return Promise.allSettled(
    chatIds.map(
      (chatId) =>
        new Promise((resolve, reject) => {
          const payload = Buffer.from(
            JSON.stringify({
              chat_id: chatId,
              text,
              parse_mode: "HTML",
              disable_web_page_preview: true,
            }),
            "utf8"
          );
          const req = https.request(
            {
              hostname: "api.telegram.org",
              port: 443,
              path: `/bot${botToken}/sendMessage`,
              method: "POST",
              family: 4,
              timeout: 8000,
              headers: {
                "Content-Type": "application/json",
                "Content-Length": payload.length,
              },
            },
            (res) => {
              res.on("data", () => {});
              res.on("end", resolve);
            }
          );
          req.on("timeout", () => req.destroy(new Error("Telegram timeout")));
          req.on("error", reject);
          req.write(payload);
          req.end();
        })
    )
  );
}

exports.handler = async (event) => {
  const txRef = (event.queryStringParameters?.tx_ref || "").trim();
  const secretKey = (process.env.CHAPA_SECRET_KEY || "").trim();

  if (!txRef || !/^SG-TORA-[A-Z0-9]{4,16}$/i.test(txRef)) {
    return jsonResponse(400, { error: "Invalid transaction reference." });
  }

  if (!secretKey) {
    return jsonResponse(503, { error: "Chapa is not configured." });
  }

  try {
    const verifyRes = await httpsGetJson(
      "api.chapa.co",
      `/v1/transaction/verify/${encodeURIComponent(txRef)}`,
      { Authorization: `Bearer ${secretKey}` }
    );

    const result = JSON.parse(verifyRes.body || "{}");
    const tx = result.data || {};
    const verified =
      verifyRes.statusCode >= 200 &&
      verifyRes.statusCode < 300 &&
      result.status === "success" &&
      tx.status === "success" &&
      tx.currency === "ETB";

    if (verified) {
      const botToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
      const chatIds = (process.env.TELEGRAM_CHAT_ID || "")
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean);

      if (botToken && chatIds.length > 0 && event.queryStringParameters?.notify === "1") {
        const msg = [
          `✅ <b>PAID ONLINE (Chapa) — Sofiya Guest House</b>`,
          ``,
          `📌 <b>Ref:</b> <code>${escapeHtml(txRef)}</code>`,
          `👤 <b>Guest:</b> ${escapeHtml(tx.first_name || "")} ${escapeHtml(tx.last_name || "")}`,
          `💰 <b>Amount Paid:</b> ${Number(tx.amount || 0).toLocaleString("en-US")} ETB`,
          `🏦 <b>Method:</b> ${escapeHtml(tx.method || "Chapa / Telebirr / Bank")}`,
          `🧾 <b>Chapa Ref:</b> <code>${escapeHtml(tx.reference || txRef)}</code>`,
        ].join("\n");
        await postTelegram(botToken, chatIds, msg);
      }
    }

    return jsonResponse(200, {
      verified,
      status: tx.status || result.status || "pending",
      txRef,
      amount: Number(tx.amount || 0),
      currency: tx.currency || "ETB",
      method: tx.method || "Chapa",
      reference: tx.reference || txRef,
    });
  } catch (err) {
    console.error("Chapa verify error:", err);
    return jsonResponse(502, {
      verified: false,
      error: "Could not verify payment right now.",
    });
  }
};
