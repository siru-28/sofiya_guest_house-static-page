const API_BASE =
  window.location.protocol === "file:" ||
  ((window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1") &&
    window.location.port !== "3000")
    ? "http://localhost:3000"
    : "";

const TOKEN_STORAGE_KEY = "sofiya_admin_token";
let currentStatusFilter = "all";
let currentSearch = "";
let cachedBookings = [];

document.addEventListener("DOMContentLoaded", () => {
  checkServerHealth();
  initWalkInDefaults();
  bindEvents();

  if (getToken()) {
    showDashboard();
    loadBookings();
  } else {
    showLogin();
  }
});

function getToken() {
  return sessionStorage.getItem(TOKEN_STORAGE_KEY) || "";
}

function setToken(token) {
  if (token) {
    sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

async function checkServerHealth() {
  const note = document.getElementById("serverStatusNote");
  if (!note) return;
  try {
    const res = await fetch(`${API_BASE}/api/health`);
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok) {
      note.innerHTML =
        '<span class="text-success fw-semibold"><i class="bi bi-check-circle-fill me-1"></i>Database server connected</span>';
    } else {
      note.innerHTML =
        '<span class="text-warning-emphasis"><i class="bi bi-exclamation-triangle-fill me-1"></i>Backend reachable, check MySQL (XAMPP) connection.</span>';
    }
  } catch (_err) {
    note.innerHTML =
      '<span class="text-danger"><i class="bi bi-wifi-off me-1"></i>Admin requires the Node.js + MySQL backend (<code>node server.js</code>).</span>';
  }
}

function showLogin() {
  document.getElementById("loginSection")?.classList.remove("d-none");
  document.getElementById("dashboardSection")?.classList.add("d-none");
  document.getElementById("logoutBtn")?.classList.add("d-none");
}

function showDashboard() {
  document.getElementById("loginSection")?.classList.add("d-none");
  document.getElementById("dashboardSection")?.classList.remove("d-none");
  document.getElementById("logoutBtn")?.classList.remove("d-none");
}

function showDashAlert(type, msg) {
  const el = document.getElementById("dashboardAlert");
  if (!el) return;
  el.className = `alert alert-${type} mb-4`;
  el.textContent = msg;
  el.classList.remove("d-none");
  setTimeout(() => el.classList.add("d-none"), 4000);
}

function initWalkInDefaults() {
  const inEl = document.getElementById("walkInCheckIn");
  const outEl = document.getElementById("walkInCheckOut");
  if (!inEl || !outEl) return;

  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const toIso = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;

  inEl.value = toIso(today);
  outEl.value = toIso(tomorrow);
}

function bindEvents() {
  const loginForm = document.getElementById("adminLoginForm");
  const loginAlert = document.getElementById("loginAlert");
  const logoutBtn = document.getElementById("logoutBtn");
  const refreshBtn = document.getElementById("refreshBtn");
  const exportCsvBtn = document.getElementById("exportCsvBtn");
  const searchInput = document.getElementById("searchInput");
  const walkInForm = document.getElementById("walkInForm");

  loginForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (loginAlert) loginAlert.classList.add("d-none");

    const username = document.getElementById("adminUsername")?.value.trim() || "";
    const password = document.getElementById("adminPassword")?.value || "";

    try {
      const res = await fetch(`${API_BASE}/api/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.token) {
        if (loginAlert) {
          loginAlert.className = "alert alert-danger mb-3";
          loginAlert.textContent = data.error || "Login failed.";
          loginAlert.classList.remove("d-none");
        }
        return;
      }
      setToken(data.token);
      showDashboard();
      loadBookings();
    } catch (_err) {
      if (loginAlert) {
        loginAlert.className = "alert alert-danger mb-3";
        loginAlert.textContent =
          "Could not reach server. Make sure node server.js is running.";
        loginAlert.classList.remove("d-none");
      }
    }
  });

  logoutBtn?.addEventListener("click", () => {
    setToken("");
    showLogin();
  });

  refreshBtn?.addEventListener("click", loadBookings);
  exportCsvBtn?.addEventListener("click", exportBookingsCsv);

  document
    .querySelectorAll("#statusFilterGroup .status-pill-btn")
    .forEach((btn) => {
      btn.addEventListener("click", () => {
        currentStatusFilter = btn.dataset.status || "all";
        document
          .querySelectorAll("#statusFilterGroup .status-pill-btn")
          .forEach((b) => b.classList.toggle("active", b === btn));
        loadBookings();
      });
    });

  let searchTimer = null;
  searchInput?.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      currentSearch = searchInput.value.trim();
      loadBookings();
    }, 250);
  });

  walkInForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      guestName: document.getElementById("walkInName")?.value.trim(),
      guestPhone: document.getElementById("walkInPhone")?.value.trim(),
      checkIn: document.getElementById("walkInCheckIn")?.value,
      checkOut: document.getElementById("walkInCheckOut")?.value,
      guests: Number(document.getElementById("walkInGuests")?.value || 1),
      roomNumber: document.getElementById("walkInRoom")?.value.trim(),
      status: document.getElementById("walkInStatus")?.value,
      paymentStatus: document.getElementById("walkInPayment")?.value,
      guestNotes: document.getElementById("walkInNotes")?.value.trim(),
    };

    try {
      const res = await fetch(`${API_BASE}/api/admin/bookings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showDashAlert("danger", data.error || "Could not create booking.");
        return;
      }

      const modalEl = document.getElementById("walkInModal");
      if (modalEl && typeof bootstrap !== "undefined") {
        bootstrap.Modal.getInstance(modalEl)?.hide();
      }
      walkInForm.reset();
      initWalkInDefaults();
      showDashAlert("success", `Walk-in booking ${data.refNumber} created.`);
      loadBookings();
    } catch (_err) {
      showDashAlert("danger", "Server error while creating walk-in booking.");
    }
  });
}

async function loadBookings() {
  const params = new URLSearchParams();
  if (currentStatusFilter !== "all") params.set("status", currentStatusFilter);
  if (currentSearch) params.set("q", currentSearch);

  try {
    const res = await fetch(`${API_BASE}/api/admin/bookings?${params}`, {
      headers: { Authorization: `Bearer ${getToken()}` },
    });

    if (res.status === 401) {
      setToken("");
      showLogin();
      return;
    }

    const data = await res.json();
    if (!res.ok) {
      showDashAlert("danger", data.error || "Failed to load bookings.");
      return;
    }

    cachedBookings = data.bookings || [];
    renderStats(data.stats || {});
    renderBookings(cachedBookings);
  } catch (_err) {
    showDashAlert("danger", "Network error loading bookings.");
  }
}

function renderStats(stats) {
  document.getElementById("statTotal").textContent = stats.totalBookings ?? 0;
  document.getElementById("statPending").textContent = stats.pendingCount ?? 0;
  document.getElementById("statConfirmed").textContent =
    stats.confirmedCount ?? 0;
  document.getElementById("statCheckedIn").textContent =
    stats.checkedInCount ?? 0;
  document.getElementById("statTotalRooms").textContent = stats.totalRooms ?? 12;
  document.getElementById("statAvailable").textContent =
    stats.availableRooms ?? 12;
  document.getElementById("statPaidRevenue").textContent = `${Number(
    stats.paidRevenue || 0
  ).toLocaleString("en-US")} ETB`;
  document.getElementById("statUnpaidRevenue").textContent = `${Number(
    stats.unpaidRevenue || 0
  ).toLocaleString("en-US")} ETB`;
}

function renderBookings(bookings) {
  const tbody = document.getElementById("bookingsTableBody");
  const mobileList = document.getElementById("bookingsMobileList");
  const emptyState = document.getElementById("emptyState");

  if (!tbody || !mobileList || !emptyState) return;

  if (bookings.length === 0) {
    tbody.innerHTML = "";
    mobileList.innerHTML = "";
    emptyState.classList.remove("d-none");
    return;
  }

  emptyState.classList.add("d-none");

  tbody.innerHTML = bookings
    .map(
      (b) => `
      <tr data-id="${b.id}">
        <td><code class="fw-semibold">${escapeHtml(b.refNumber)}</code></td>
        <td>
          <div class="fw-semibold text-primary-dark">${escapeHtml(b.guestName)}</div>
          <a href="tel:${escapeHtml(b.guestPhone)}" class="small text-muted text-decoration-none">${escapeHtml(b.guestPhone)}</a>
          ${b.guestNotes ? `<div class="small text-secondary mt-1">${escapeHtml(b.guestNotes)}</div>` : ""}
        </td>
        <td>
          <div class="small fw-semibold">${escapeHtml(b.checkIn)} → ${escapeHtml(b.checkOut)}</div>
          <div class="small text-muted">${b.nights} night(s) · ${b.guests} guest(s)</div>
        </td>
        <td class="fw-bold text-success">${Number(b.totalAmount).toLocaleString("en-US")} ETB</td>
        <td>
          <input type="text" class="form-control form-control-sm room-input" value="${escapeHtml(b.roomNumber || "")}" placeholder="R-01" data-action="room" data-id="${b.id}" />
        </td>
        <td>
          <select class="form-select form-select-sm" data-action="status" data-id="${b.id}">
            ${statusOptionsHtml(b.status)}
          </select>
        </td>
        <td>
          <select class="form-select form-select-sm" data-action="payment" data-id="${b.id}">
            ${paymentOptionsHtml(b.paymentStatus)}
          </select>
        </td>
        <td class="text-end">
          <button type="button" class="btn btn-outline-danger btn-sm" data-action="delete" data-id="${b.id}" aria-label="Delete booking">
            <i class="bi bi-trash"></i>
          </button>
        </td>
      </tr>`
    )
    .join("");

  mobileList.innerHTML = bookings
    .map(
      (b) => `
      <div class="booking-mobile-card" data-id="${b.id}">
        <div class="d-flex justify-content-between align-items-start mb-2">
          <div>
            <code class="fw-semibold">${escapeHtml(b.refNumber)}</code>
            <div class="fw-bold text-primary-dark mt-1">${escapeHtml(b.guestName)}</div>
            <a href="tel:${escapeHtml(b.guestPhone)}" class="small text-muted text-decoration-none">${escapeHtml(b.guestPhone)}</a>
          </div>
          <span class="fw-bold text-success">${Number(b.totalAmount).toLocaleString("en-US")} ETB</span>
        </div>
        <div class="small text-muted mb-2">
          ${escapeHtml(b.checkIn)} → ${escapeHtml(b.checkOut)} (${b.nights} night(s) · ${b.guests} guest(s))
        </div>
        ${b.guestNotes ? `<div class="small text-secondary bg-light rounded p-2 mb-2">${escapeHtml(b.guestNotes)}</div>` : ""}
        <div class="row g-2">
          <div class="col-4">
            <input type="text" class="form-control form-control-sm" value="${escapeHtml(b.roomNumber || "")}" placeholder="Room" data-action="room" data-id="${b.id}" />
          </div>
          <div class="col-4">
            <select class="form-select form-select-sm" data-action="status" data-id="${b.id}">
              ${statusOptionsHtml(b.status)}
            </select>
          </div>
          <div class="col-4">
            <select class="form-select form-select-sm" data-action="payment" data-id="${b.id}">
              ${paymentOptionsHtml(b.paymentStatus)}
            </select>
          </div>
        </div>
        <div class="text-end mt-2">
          <button type="button" class="btn btn-outline-danger btn-sm" data-action="delete" data-id="${b.id}">
            <i class="bi bi-trash me-1"></i> Delete
          </button>
        </div>
      </div>`
    )
    .join("");

  bindRowActions(tbody);
  bindRowActions(mobileList);
}

function bindRowActions(container) {
  container.querySelectorAll("[data-action='status']").forEach((el) => {
    el.addEventListener("change", () =>
      updateBookingField(el.dataset.id, { status: el.value })
    );
  });

  container.querySelectorAll("[data-action='payment']").forEach((el) => {
    el.addEventListener("change", () =>
      updateBookingField(el.dataset.id, { paymentStatus: el.value })
    );
  });

  container.querySelectorAll("[data-action='room']").forEach((el) => {
    el.addEventListener("change", () =>
      updateBookingField(el.dataset.id, { roomNumber: el.value.trim() })
    );
  });

  container.querySelectorAll("[data-action='delete']").forEach((btn) => {
    btn.addEventListener("click", () => deleteBooking(btn.dataset.id));
  });
}

async function updateBookingField(id, patch) {
  try {
    const res = await fetch(`${API_BASE}/api/admin/bookings/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${getToken()}`,
      },
      body: JSON.stringify(patch),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showDashAlert("danger", data.error || "Update failed.");
      loadBookings();
      return;
    }
    showDashAlert("success", "Booking updated.");
    loadBookings();
  } catch (_err) {
    showDashAlert("danger", "Network error updating booking.");
  }
}

async function deleteBooking(id) {
  if (!window.confirm("Are you sure you want to delete this booking record?")) {
    return;
  }
  try {
    const res = await fetch(`${API_BASE}/api/admin/bookings/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${getToken()}` },
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      showDashAlert("danger", data.error || "Delete failed.");
      return;
    }
    showDashAlert("success", "Booking deleted.");
    loadBookings();
  } catch (_err) {
    showDashAlert("danger", "Network error deleting booking.");
  }
}

function exportBookingsCsv() {
  if (!cachedBookings.length) {
    showDashAlert("warning", "No bookings to export.");
    return;
  }
  const headers = [
    "Ref",
    "Guest Name",
    "Phone",
    "Check-in",
    "Check-out",
    "Guests",
    "Nights",
    "Total (ETB)",
    "Room",
    "Status",
    "Payment",
    "Notes",
  ];
  const rows = cachedBookings.map((b) => [
    b.refNumber,
    b.guestName,
    b.guestPhone,
    b.checkIn,
    b.checkOut,
    b.guests,
    b.nights,
    b.totalAmount,
    b.roomNumber || "",
    b.status,
    b.paymentStatus,
    b.guestNotes || "",
  ]);

  const csv = [headers, ...rows]
    .map((row) =>
      row.map((val) => `"${String(val).replace(/"/g, '""')}"`).join(",")
    )
    .join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `sofiya-bookings-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function statusOptionsHtml(selected) {
  const options = [
    ["pending", "Pending"],
    ["confirmed", "Confirmed"],
    ["checked_in", "Checked In"],
    ["checked_out", "Checked Out"],
    ["cancelled", "Cancelled"],
  ];
  return options
    .map(
      ([val, label]) =>
        `<option value="${val}" ${val === selected ? "selected" : ""}>${label}</option>`
    )
    .join("");
}

function paymentOptionsHtml(selected) {
  const options = [
    ["unpaid", "Unpaid"],
    ["paid_cash", "Paid (Cash)"],
    ["paid_telebirr", "Paid (Telebirr)"],
    ["paid_chapa", "Paid (Online / Chapa)"],
  ];
  return options
    .map(
      ([val, label]) =>
        `<option value="${val}" ${val === selected ? "selected" : ""}>${label}</option>`
    )
    .join("");
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
