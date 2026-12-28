/* Shared behaviour for every page: header, menu, gentle fades, optional hero video. */
(function () {
  document.documentElement.classList.remove("no-js");
  var cfg = window.HIWANG || {};
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Header turns solid once the hero is passed
  var header = document.querySelector(".site-header");
  if (header && !header.classList.contains("always-solid")) {
    var onScroll = function () { header.classList.toggle("is-solid", window.scrollY > 40); };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  // Mobile menu
  var toggle = document.querySelector(".menu-toggle");
  var nav = document.getElementById("site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.textContent = open ? "Close" : "Menu";
      if (header) header.classList.add("is-solid");
    });
    nav.addEventListener("click", function (e) { if (e.target.tagName === "A") { nav.classList.remove("open"); toggle.setAttribute("aria-expanded", "false"); toggle.textContent = "Menu"; } });
  }

  // WhatsApp links get the number from config.js
  document.querySelectorAll("[data-whatsapp]").forEach(function (a) {
    var text = a.getAttribute("data-whatsapp") || "Hello Hiwang, I have a question about a stay.";
    a.href = "https://wa.me/" + cfg.whatsapp + "?text=" + encodeURIComponent(text);
    a.target = "_blank"; a.rel = "noopener";
  });
  document.querySelectorAll("[data-email]").forEach(function (a) { a.href = "mailto:" + cfg.email; if (!a.textContent.trim()) a.textContent = cfg.email; });
  document.querySelectorAll("[data-phone]").forEach(function (el) { el.textContent = cfg.whatsappDisplay; });
  document.querySelectorAll("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });

  // Gentle fade for images and blocks
  var fades = document.querySelectorAll(".fade");
  if (reduce || !("IntersectionObserver" in window)) {
    fades.forEach(function (el) { el.classList.add("in"); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    fades.forEach(function (el) { io.observe(el); });
  }

  // Optional background video. Add data-video="assets/video/name.mp4" to a .hero-media
  // or .video-moment element. Phones, slow connections, data saver and reduced motion keep the poster image.
  var conn = navigator.connection || {};
  var slow = conn.saveData || /(^|-)2g|3g/.test(conn.effectiveType || "");
  document.querySelectorAll("[data-video]").forEach(function (box) {
    if (reduce || slow || window.innerWidth < 768) return;
    var v = document.createElement("video");
    v.muted = true; v.loop = true; v.playsInline = true; v.autoplay = true;
    v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("aria-hidden", "true");
    v.preload = "auto";
    var img = box.querySelector("img");
    if (img) v.poster = img.currentSrc || img.src;
    v.src = box.getAttribute("data-video");
    v.style.opacity = "0"; v.style.transition = "opacity 1.6s ease";
    v.addEventListener("playing", function () { v.style.opacity = "1"; });
    box.appendChild(v);
    var p = v.play(); if (p && p.catch) p.catch(function () { v.remove(); });
  });
})();
