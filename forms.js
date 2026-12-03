/* ==========================================================================
   VYRON SUMMIT — forms.js
   1. Wires every  [data-form="register" | "contact"]  button to the Google Form
      link set in  VYRON_CONFIG.forms  (see the config block in index.html).
   2. Runs the popup used by the Hackathon "KNOW MORE" button.
   3. Shows a text box instead of a broken image if the college logo file is missing.

   You normally never need to edit this file - paste your links in index.html.
   ========================================================================== */
(function () {
  "use strict";

  var forms = (window.VYRON_CONFIG && window.VYRON_CONFIG.forms) || {};
  var modal = document.getElementById("modal");
  var modalTitle = document.getElementById("modalTitle");
  var modalSub = document.getElementById("modalSub");
  var modalCloseTimer;

  /* ---------- Popup ---------- */
  function openModal(title, sub) {
    if (!modal) return;
    window.clearTimeout(modalCloseTimer);
    modal.classList.remove("is-closing");
    modalTitle.textContent = title;
    modalSub.textContent = sub;
    if (typeof modal.showModal === "function") {
      if (!modal.open) modal.showModal();
    } else {
      modal.setAttribute("open", ""); // very old browsers: simple non-modal fallback
    }
  }

  function closeModal() {
    if (!modal) return;
    if (!modal.open && !modal.hasAttribute("open")) return;
    if (modal.classList.contains("is-closing")) return;

    function finishClose() {
      window.clearTimeout(modalCloseTimer);
      modal.classList.remove("is-closing");
      if (typeof modal.close === "function") modal.close();
      else modal.removeAttribute("open");
    }

    modal.classList.add("is-closing");
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finishClose();
    } else {
      modalCloseTimer = window.setTimeout(finishClose, 240);
    }
  }

  if (modal) {
    document.getElementById("modalClose").addEventListener("click", closeModal);
    modal.addEventListener("cancel", function (e) {
      e.preventDefault();
      closeModal();
    });
    // Click on the dark backdrop (outside the card) closes it. Esc works natively.
    modal.addEventListener("click", function (e) {
      if (e.target === modal) closeModal();
    });
  }

  /* ---------- Hackathon: KNOW MORE -> "Access Denied / Coming Soon" ---------- */
  var hackMore = document.getElementById("hackMore");
  if (hackMore) {
    hackMore.addEventListener("click", function () {
      openModal("ACCESS DENIED", "COMING SOON");
    });
  }

  /* ---------- Google Form buttons ---------- */
  var isRealLink = function (url) {
    return typeof url === "string" && /^https?:\/\//i.test(url.trim());
  };

  document.querySelectorAll("[data-form]").forEach(function (btn) {
    var url = forms[btn.getAttribute("data-form")];

    if (isRealLink(url)) {
      btn.href = url.trim();
      btn.target = "_blank";
      btn.rel = "noopener noreferrer";
    } else {
      // Link not filled in yet: don't send visitors to a broken page.
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        openModal("COMING SOON", "THIS FORM IS NOT LIVE YET");
      });
    }
  });

  /* ---------- Host logo safety net ----------
     If assets/branding/college-logo.png is missing or misspelt (file names are
     case-sensitive online!), show the plain text box instead of a broken-image icon. */
  var logo = document.querySelector("#organisers img");
  if (logo) {
    var showSlot = function () {
      var slot = document.createElement("div");
      slot.id = "logoSlot";
      slot.className = "logo-slot mono";
      slot.textContent = "OFFICIAL COLLEGE LOGO — TO BE SUPPLIED";
      logo.parentElement.insertAdjacentElement("afterend", slot);
      logo.remove();
    };
    if (logo.complete && logo.naturalWidth === 0) showSlot();
    else logo.addEventListener("error", showSlot, { once: true });
  }

  /* ---------- Tidy up ----------
     The site's main script adds a disabled "COMING SOON" button to #cta.
     Now that real buttons live there, remove that leftover one. */
  var cta = document.getElementById("cta");
  if (cta) {
    cta.querySelectorAll(".btn:not([data-form])").forEach(function (el) {
      el.remove();
    });
  }
})();
