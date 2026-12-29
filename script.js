const NIGHTLY_RATE = 500; // 500 ETB per night
const IS_LOCAL_ORIGIN =
  window.location.protocol === "file:" ||
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1";
const IS_NETLIFY_RUNTIME =
  !IS_LOCAL_ORIGIN || window.location.port === "8888";
const CHAPA_INIT_ENDPOINT = IS_NETLIFY_RUNTIME
  ? "/.netlify/functions/chapa-init"
  : window.location.port === "3000"
    ? "/api/payments/chapa/init"
    : "http://localhost:3000/api/payments/chapa/init";

const BOOKING_ENDPOINT = IS_NETLIFY_RUNTIME
  ? "/.netlify/functions/bookings"
  : window.location.port === "3000"
    ? "/api/bookings"
    : "http://localhost:3000/api/bookings";

document.addEventListener("DOMContentLoaded", () => {
  initNavbarBehavior();
  initGallery();
  initBookingForm();
});

function initGallery() {
  const filterBtns = document.querySelectorAll("#galleryFilters .gallery-filter-btn");
  const galleryItems = document.querySelectorAll("#galleryGrid .gallery-item");
  const lightboxEl = document.getElementById("galleryLightboxModal");
  const lightboxImg = document.getElementById("galleryLightboxImg");
  const lightboxCaption = document.getElementById("galleryLightboxCaption");

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const filter = btn.dataset.filter || "all";
      filterBtns.forEach((b) => b.classList.toggle("active", b === btn));
      galleryItems.forEach((item) => {
        const match = filter === "all" || item.dataset.category === filter;
        item.classList.toggle("d-none", !match);
      });
    });
  });

  if (lightboxEl && lightboxImg && typeof bootstrap !== "undefined") {
    const modal = new bootstrap.Modal(lightboxEl);
    document.querySelectorAll("#galleryGrid .gallery-card").forEach((card) => {
      const openLightbox = () => {
        lightboxImg.src = card.dataset.src || "";
        lightboxImg.alt = card.dataset.caption || "Sofiya Guest House photo";
        if (lightboxCaption) {
          lightboxCaption.textContent =
            card.dataset.caption || "Sofiya Guest House Photo";
        }
        modal.show();
      };
      card.addEventListener("click", openLightbox);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openLightbox();
        }
      });
    });
  }
}

function initNavbarBehavior() {
  const mainNav = document.getElementById("mainNav");
  const navCollapseEl = document.getElementById("sofiyaNav");
  const navLinks = document.querySelectorAll("#sofiyaNav .nav-link");

  if (mainNav) {
    const onScroll = () => {
      mainNav.classList.toggle("navbar-scrolled", window.scrollY > 12);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  // Close mobile collapse menu after clicking any anchor inside it
  if (navCollapseEl && typeof bootstrap !== "undefined") {
    const clickableItems = navCollapseEl.querySelectorAll("a[href^='#']");
    clickableItems.forEach((link) => {
      link.addEventListener("click", () => {
        if (navCollapseEl.classList.contains("show")) {
          const instance =
            bootstrap.Collapse.getInstance(navCollapseEl) ||
            new bootstrap.Collapse(navCollapseEl, { toggle: false });
          instance.hide();
        }
      });
    });
  }

  // Highlight active section link while scrolling
  const sections = Array.from(navLinks)
    .map((link) => {
      const targetId = link.getAttribute("href");
      return targetId && targetId.startsWith("#")
        ? document.querySelector(targetId)
        : null;
    })
    .filter(Boolean);

  if (sections.length > 0 && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = `#${entry.target.id}`;
            navLinks.forEach((l) => {
              l.classList.toggle("active", l.getAttribute("href") === id);
            });
          }
        });
      },
      { rootMargin: "-35% 0px -55% 0px" }
    );

    sections.forEach((section) => observer.observe(section));
  }
}

function initBookingForm() {
  const checkInInput = document.getElementById("checkInDate");
  const checkOutInput = document.getElementById("checkOutDate");
  const guestNameInput = document.getElementById("guestName");
  const guestPhoneInput = document.getElementById("guestPhone");
  const guestNotesInput = document.getElementById("guestNotes");
  const guestsCountSelect = document.getElementById("guestsCount");
  const bookingForm = document.getElementById("bookingForm");
  const bookingAlert = document.getElementById("bookingAlert");
  const submitBtn = document.getElementById("bookingSubmitBtn");

  if (!checkInInput || !checkOutInput || !bookingForm) {
    return;
  }

  function toLocalIsoDate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function parseLocalDate(dateStr) {
    if (!dateStr) return null;
    const parts = dateStr.split("-");
    if (parts.length !== 3) return null;
    const parsed = new Date(
      Number(parts[0]),
      Number(parts[1]) - 1,
      Number(parts[2])
    );
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  function addDays(date, days) {
    const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    copy.setDate(copy.getDate() + days);
    return copy;
  }

  function isValidPhone(rawPhone) {
    const cleaned = rawPhone.replace(/[\s()-]/g, "");
    return /^(?:\+?251[79]\d{8}|0[79]\d{8}|\+\d{8,15})$/.test(cleaned);
  }

  function showAlert(type, htmlContent) {
    if (!bookingAlert) return;
    bookingAlert.className = `alert alert-${type} mb-4`;
    bookingAlert.innerHTML = htmlContent;
    bookingAlert.classList.remove("d-none");
    bookingAlert.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function hideAlert() {
    if (!bookingAlert) return;
    bookingAlert.className = "alert d-none mb-4";
    bookingAlert.innerHTML = "";
  }

  function setSubmittingState(isLoading) {
    if (!submitBtn) return;
    submitBtn.disabled = isLoading;
    const textSpan = submitBtn.querySelector(".submit-btn-text");
    const loadingSpan = submitBtn.querySelector(".submit-btn-loading");
    if (textSpan) textSpan.classList.toggle("d-none", isLoading);
    if (loadingSpan) loadingSpan.classList.toggle("d-none", !isLoading);
  }

  function updatePriceSummary() {
    const inDate = parseLocalDate(checkInInput.value);
    const outDate = parseLocalDate(checkOutInput.value);
    const nightsEl = document.getElementById("displayNights");
    const totalEl = document.getElementById("displayTotal");
    const isAm = document.documentElement.lang === "am";

    if (!inDate || !outDate || outDate <= inDate) {
      if (nightsEl) nightsEl.textContent = isAm ? "0 ሌሊቶች" : "0 Nights";
      if (totalEl) totalEl.textContent = isAm ? "0 ብር" : "0 ETB";
      return 0;
    }

    const utcIn = Date.UTC(
      inDate.getFullYear(),
      inDate.getMonth(),
      inDate.getDate()
    );
    const utcOut = Date.UTC(
      outDate.getFullYear(),
      outDate.getMonth(),
      outDate.getDate()
    );
    const nights = Math.round((utcOut - utcIn) / (1000 * 60 * 60 * 24));
    const total = nights * NIGHTLY_RATE;

    if (nightsEl) {
      nightsEl.textContent = isAm
        ? `${nights} ${nights === 1 ? "ሌሊት" : "ሌሊቶች"}`
        : `${nights} ${nights === 1 ? "Night" : "Nights"}`;
    }
    if (totalEl) {
      totalEl.textContent = isAm
        ? `${total.toLocaleString("en-US")} ብር`
        : `${total.toLocaleString("en-US")} ETB`;
    }

    return nights;
  }

  window.addEventListener("sofiya:langchange", updatePriceSummary);

  // Initialize default dates: Check-in = Today, Check-out = Tomorrow
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = addDays(today, 1);

  const todayIso = toLocalIsoDate(today);
  const tomorrowIso = toLocalIsoDate(tomorrow);

  checkInInput.min = todayIso;
  checkInInput.value = todayIso;
  checkOutInput.min = tomorrowIso;
  checkOutInput.value = tomorrowIso;
  updatePriceSummary();

  checkInInput.addEventListener("change", () => {
    checkInInput.classList.remove("is-invalid");
    hideAlert();
    const inDate = parseLocalDate(checkInInput.value);
    if (inDate) {
      const minOut = addDays(inDate, 1);
      const minOutIso = toLocalIsoDate(minOut);
      checkOutInput.min = minOutIso;

      const currentOut = parseLocalDate(checkOutInput.value);
      if (!currentOut || currentOut <= inDate) {
        checkOutInput.value = minOutIso;
      }
    }
    updatePriceSummary();
  });

  checkOutInput.addEventListener("change", () => {
    checkOutInput.classList.remove("is-invalid");
    hideAlert();
    updatePriceSummary();
  });

  [guestNameInput, guestPhoneInput].forEach((input) => {
    if (!input) return;
    input.addEventListener("input", () => {
      input.classList.remove("is-invalid");
      hideAlert();
    });
  });

  let isSubmitting = false;

  bookingForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    hideAlert();

    const guestName = guestNameInput?.value.trim() || "";
    const guestPhone = guestPhoneInput?.value.trim() || "";
    const guestNotes = guestNotesInput?.value.trim() || "";
    const checkIn = checkInInput.value;
    const checkOut = checkOutInput.value;
    const guests = Number(guestsCountSelect?.value || 1);

    const inDate = parseLocalDate(checkIn);
    const outDate = parseLocalDate(checkOut);
    const nights = updatePriceSummary();

    let firstInvalid = null;

    if (!inDate || inDate < today) {
      checkInInput.classList.add("is-invalid");
      firstInvalid = firstInvalid || checkInInput;
    } else {
      checkInInput.classList.remove("is-invalid");
    }

    if (!outDate || !inDate || outDate <= inDate || nights <= 0) {
      checkOutInput.classList.add("is-invalid");
      firstInvalid = firstInvalid || checkOutInput;
    } else {
      checkOutInput.classList.remove("is-invalid");
    }

    if (guestName.length < 2) {
      guestNameInput?.classList.add("is-invalid");
      firstInvalid = firstInvalid || guestNameInput;
    } else {
      guestNameInput?.classList.remove("is-invalid");
    }

    if (!isValidPhone(guestPhone)) {
      guestPhoneInput?.classList.add("is-invalid");
      firstInvalid = firstInvalid || guestPhoneInput;
    } else {
      guestPhoneInput?.classList.remove("is-invalid");
    }

    if (firstInvalid) {
      firstInvalid.focus();
      showAlert(
        "warning",
        '<i class="bi bi-exclamation-triangle-fill me-2"></i>Please review the highlighted fields before submitting your reservation.'
      );
      return;
    }

    const paymentChoice =
      document.querySelector('input[name="paymentChoice"]:checked')?.value ||
      "arrival";
    const totalAmount = nights * NIGHTLY_RATE;
    const payload = {
      guestName,
      guestPhone,
      guestNotes,
      checkIn,
      checkOut,
      guests,
      nights,
      nightlyRate: NIGHTLY_RATE,
      totalAmount,
      paymentChoice,
    };

    isSubmitting = true;
    setSubmittingState(true);

    function buildWhatsAppFallbackHtml(headline, detail) {
      const waText = encodeURIComponent(
        `Hello Sofiya Guest House, I would like to book a room:\n` +
          `Name: ${guestName}\n` +
          `Phone: ${guestPhone}\n` +
          `Check-in: ${checkIn}\n` +
          `Check-out: ${checkOut}\n` +
          `Guests: ${guests}\n` +
          `Total: ${totalAmount} ETB (${nights} night${nights > 1 ? "s" : ""})` +
          (guestNotes ? `\nNotes: ${guestNotes}` : "")
      );

      return (
        `<div class="fw-semibold mb-1"><i class="bi bi-exclamation-circle-fill me-2"></i>${escapeHtml(headline)}</div>` +
        `<div class="small mb-3">${escapeHtml(detail)}</div>` +
        `<div class="d-flex flex-wrap gap-2">` +
        `<a href="tel:+251928717087" class="btn btn-sm btn-dark rounded-pill px-3"><i class="bi bi-telephone-fill me-1"></i>Call 0928 71 70 87</a>` +
        `<a href="https://wa.me/251928717087?text=${waText}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-success rounded-pill px-3"><i class="bi bi-whatsapp me-1"></i>Send Booking via WhatsApp</a>` +
        `</div>`
      );
    }

    try {
      // Online Payment flow (Telebirr / CBE / Banks via Chapa)
      if (paymentChoice === "chapa") {
        const payRes = await fetch(CHAPA_INIT_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const payData = await payRes.json().catch(() => ({}));

        if (!payRes.ok || !payData.checkoutUrl) {
          showAlert(
            "warning",
            buildWhatsAppFallbackHtml(
              payData.error ||
                "Online payment is not available right now.",
              "You can switch to 'Pay on Arrival' above, or contact us directly:"
            )
          );
          return;
        }

        // Save pending booking details so confirmation.html can display them on return
        sessionStorage.setItem(
          "sofiya_booking",
          JSON.stringify({
            ...payload,
            refNumber: payData.txRef,
            nights: payData.nights || nights,
            totalAmount: payData.totalAmount || totalAmount,
            paymentStatus: "pending_chapa",
          })
        );

        window.location.href = payData.checkoutUrl;
        return;
      }

      const res = await fetch(BOOKING_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const errMsg =
          data.error ||
          "Could not complete your booking right now. Please check your details or call us directly.";
        if (res.status >= 500 || res.status === 404) {
          showAlert(
            "danger",
            buildWhatsAppFallbackHtml(
              errMsg,
              "To reserve your room without delay, please confirm directly by phone or WhatsApp:"
            )
          );
        } else {
          showAlert(
            "danger",
            `<i class="bi bi-x-circle-fill me-2"></i>${escapeHtml(errMsg)}`
          );
        }
        return;
      }

      const confirmedRef = data.refNumber;
      const confirmedNights = data.nights || nights;
      const confirmedTotal = data.totalAmount || totalAmount;

      // Record submission in Netlify Forms when hosted on Netlify
      if (IS_NETLIFY_RUNTIME) {
        const refField = document.getElementById("bookingRefField");
        const nightsField = document.getElementById("bookingNightsField");
        const totalField = document.getElementById("bookingTotalField");
        if (refField) refField.value = confirmedRef || "";
        if (nightsField) nightsField.value = String(confirmedNights);
        if (totalField) totalField.value = String(confirmedTotal);

        try {
          await fetch("/", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams(new FormData(bookingForm)).toString(),
          });
        } catch (formErr) {
          console.warn("Netlify Forms backup failed:", formErr);
        }
      }

      sessionStorage.setItem(
        "sofiya_booking",
        JSON.stringify({
          ...payload,
          refNumber: confirmedRef,
          nights: confirmedNights,
          totalAmount: confirmedTotal,
        })
      );

      window.location.href = "confirmation.html";
    } catch (_err) {
      showAlert(
        "danger",
        buildWhatsAppFallbackHtml(
          "Online booking server is currently unreachable.",
          "To make sure your room is reserved without delay, please confirm directly by phone or WhatsApp:"
        )
      );
    } finally {
      isSubmitting = false;
      setSubmittingState(false);
    }
  });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
