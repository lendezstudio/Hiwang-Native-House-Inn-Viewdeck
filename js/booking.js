/* Request to Book
   ----------------------------------------------------------------------------
   Turns the form into one complete request and hands it to WhatsApp or email.
   Nothing is stored and nothing is confirmed here.

   Structure, so a real calendar can be connected later:
     readRequest(form)      -> plain object with everything the guest entered
     validate(request)      -> list of { field, message }
     HiwangBooking.adapter  -> replace checkAvailability() with a call to a
                               booking system; today it always returns null
     formatMessage(request) -> the text sent to the team
     channels               -> WhatsApp and email links
   ---------------------------------------------------------------------------- */
(function () {
  "use strict";
  var cfg = window.HIWANG || {};
  var form = document.getElementById("booking-form");
  if (!form) return;

  var LABELS = {
    need: { stay: "Stay in a native house", tour: "Tour", transfer: "Transfer or shuttle", shoot: "Photoshoot or filming" },
    route: { "1": "Route 1: Batad", "2": "Route 2: Hapao", "3": "Route 3: Bangaan", combo: "Combine two or more routes" },
    service: { airport: "Airport shuttle", rent: "Shuttle for rent", luzon: "Transfer to a point in Luzon" }
  };

  /* ---------- Future calendar hook ---------- */
  var adapter = {
    // Return a Promise resolving to { available: true/false, note: "" } once a calendar exists.
    checkAvailability: function (request) { return Promise.resolve(null); }
  };
  window.HiwangBooking = { adapter: adapter, readRequest: readRequest, validate: validate, formatMessage: formatMessage };

  /* ---------- Helpers ---------- */
  function $(sel) { return form.querySelector(sel); }
  function val(name) { var el = form.elements[name]; return el ? String(el.value || "").trim() : ""; }
  function todayISO() { var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
  function parseISO(s) { if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null; var p = s.split("-"); var d = new Date(+p[0], +p[1] - 1, +p[2]); return isNaN(d) ? null : d; }
  function nightsBetween(a, b) { var x = parseISO(a), y = parseISO(b); return x && y ? Math.round((y - x) / 86400000) : 0; }
  function fmtDate(s) { var d = parseISO(s); return d ? d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long", year: "numeric" }) : ""; }
  function peso(n) { return "\u20B1" + n.toLocaleString("en-US"); }
  function needs() { return Array.prototype.filter.call(form.querySelectorAll('input[name="need"]'), function (c) { return c.checked; }).map(function (c) { return c.value; }); }

  /* ---------- Show only the fields that match ---------- */
  function syncSections() {
    var chosen = needs();
    form.querySelectorAll("fieldset[data-for]").forEach(function (fs) {
      var on = chosen.indexOf(fs.getAttribute("data-for")) > -1;
      fs.hidden = !on;
      fs.querySelectorAll("input, select, textarea").forEach(function (el) { el.disabled = !on; });
    });
    updateEstimate();
  }

  /* ---------- Dates: check-out can never be before check-in ---------- */
  var inEl = $("#f-in"), outEl = $("#f-out");
  var today = todayISO();
  ["#f-in", "#f-out", "#f-tourdate", "#f-tdate", "#f-sdate"].forEach(function (id) { var el = $(id); if (el) el.min = today; });
  function syncDates() {
    if (inEl.value) {
      var next = parseISO(inEl.value); next.setDate(next.getDate() + 1);
      next.setMinutes(next.getMinutes() - next.getTimezoneOffset());
      outEl.min = next.toISOString().slice(0, 10);
      if (outEl.value && outEl.value < outEl.min) outEl.value = outEl.min;
    } else { outEl.min = today; }
    updateEstimate();
  }
  inEl.addEventListener("change", syncDates);
  outEl.addEventListener("change", updateEstimate);

  // Suggest a number of houses from the number of guests (4 per house)
  var guestsEl = $("#f-guests"), housesEl = $("#f-houses"), housesTouched = false;
  housesEl.addEventListener("input", function () { housesTouched = true; updateEstimate(); });
  guestsEl.addEventListener("input", function () {
    var g = parseInt(guestsEl.value, 10);
    if (!housesTouched && g > 0) housesEl.value = Math.ceil(g / 4);
    updateEstimate();
  });

  function updateEstimate() {
    var box = $("#stay-estimate"); if (!box) return;
    var n = nightsBetween(inEl.value, outEl.value), h = parseInt(housesEl.value, 10);
    if (needs().indexOf("stay") > -1 && n > 0 && h > 0) {
      box.textContent = "Estimated stay: " + peso(n * h * (cfg.ratePerHouse || 2400)) + " (" + n + " night" + (n > 1 ? "s" : "") + " \u00D7 " + h + " house" + (h > 1 ? "s" : "") + " \u00D7 " + peso(cfg.ratePerHouse || 2400) + "). Our team confirms the final amount.";
    } else { box.textContent = ""; }
  }

  /* ---------- Read the form into one request ---------- */
  function readRequest() {
    var r = {
      needs: needs(), name: val("name"), email: val("email"), whatsapp: val("whatsapp"),
      country: val("country"), guests: parseInt(val("guests"), 10) || 0, message: val("message")
    };
    if (r.needs.indexOf("stay") > -1) { r.checkin = val("checkin"); r.checkout = val("checkout"); r.houses = parseInt(val("houses"), 10) || 0; r.nights = nightsBetween(r.checkin, r.checkout); }
    if (r.needs.indexOf("tour") > -1) { r.route = val("route"); r.tourDate = val("tourDate"); }
    if (r.needs.indexOf("transfer") > -1) { r.service = val("service"); r.transferDate = val("transferDate"); r.pickup = val("pickup"); r.destination = val("destination"); }
    if (r.needs.indexOf("shoot") > -1) { r.shootType = val("shootType"); r.shootDate = val("shootDate"); }
    return r;
  }

  /* ---------- Validation ---------- */
  function validate(r) {
    var e = [];
    if (!r.needs.length) e.push({ field: "need", message: "Choose at least one thing you need." });
    if (!r.name) e.push({ field: "name", message: "Enter your full name." });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(r.email)) e.push({ field: "email", message: "Enter a valid email address." });
    var digits = r.whatsapp.replace(/\D/g, "");
    if (!/^\+/.test(r.whatsapp) || digits.length < 8 || digits.length > 15) e.push({ field: "whatsapp", message: "Enter your WhatsApp number starting with + and your country code." });
    if (!r.country) e.push({ field: "country", message: "Enter your country." });
    if (!(r.guests >= 1)) e.push({ field: "guests", message: "Enter the number of guests." });
    if (r.needs.indexOf("stay") > -1) {
      var ci = parseISO(r.checkin), co = parseISO(r.checkout), t = parseISO(today);
      if (!ci) e.push({ field: "checkin", message: "Choose your check-in date." });
      else if (ci < t) e.push({ field: "checkin", message: "Check-in can’t be in the past." });
      if (!co) e.push({ field: "checkout", message: "Choose your check-out date." });
      else if (ci && co <= ci) e.push({ field: "checkout", message: "Check-out must be after check-in." });
      if (!(r.houses >= 1)) e.push({ field: "houses", message: "Enter how many houses you need." });
      else if (r.guests > r.houses * 4) e.push({ field: "houses", message: "Each house is for up to 4 guests. For " + r.guests + " guests, request at least " + Math.ceil(r.guests / 4) + " houses." });
    }
    if (r.needs.indexOf("tour") > -1 && !r.route) e.push({ field: "route", message: "Choose a tour route." });
    if (r.needs.indexOf("transfer") > -1) {
      if (!r.service) e.push({ field: "service", message: "Choose the type of transfer." });
      if (!r.pickup) e.push({ field: "pickup", message: "Enter your pickup point." });
      if (!r.destination) e.push({ field: "destination", message: "Enter your destination." });
      if (!r.transferDate) e.push({ field: "transferDate", message: "Choose your travel date." });
    }
    if (r.needs.indexOf("shoot") > -1 && !r.shootType) e.push({ field: "shootType", message: "Choose photoshoot or video filming." });
    ["tourDate", "transferDate", "shootDate"].forEach(function (k) { var d = parseISO(r[k] || ""); if (d && d < parseISO(today)) e.push({ field: k, message: "This date can’t be in the past." }); });
    return e;
  }

  function showErrors(errors) {
    form.querySelectorAll(".field.invalid").forEach(function (f) { f.classList.remove("invalid"); });
    form.querySelectorAll(".field .error").forEach(function (s) { s.remove(); });
    var needErr = $("#need-err"); needErr.hidden = true; needErr.textContent = "";
    var box = $("#form-errors"); box.innerHTML = "";
    if (!errors.length) return;
    var p = document.createElement("p"); p.style.margin = "0 0 .4rem"; p.style.fontWeight = "700";
    p.textContent = errors.length === 1 ? "Please fix one thing before reviewing:" : "Please fix " + errors.length + " things before reviewing:";
    var ul = document.createElement("ul"); ul.style.margin = "0"; ul.style.paddingLeft = "1.1rem";
    errors.forEach(function (er) {
      var li = document.createElement("li"); li.textContent = er.message; ul.appendChild(li);
      if (er.field === "need") { needErr.textContent = er.message; needErr.hidden = false; return; }
      var el = form.elements[er.field]; if (!el) return;
      var field = el.closest(".field"); field.classList.add("invalid");
      el.setAttribute("aria-invalid", "true");
      var s = document.createElement("span"); s.className = "error"; s.id = er.field + "-err"; s.textContent = er.message;
      field.appendChild(s); el.setAttribute("aria-describedby", s.id);
    });
    box.appendChild(p); box.appendChild(ul); box.focus();
  }
  form.addEventListener("input", function (ev) { if (ev.target.getAttribute("aria-invalid")) { ev.target.removeAttribute("aria-invalid"); var f = ev.target.closest(".field"); if (f) { f.classList.remove("invalid"); var s = f.querySelector(".error"); if (s) s.remove(); } } });

  /* ---------- The message the team receives ---------- */
  function rows(r) {
    var out = [["Request for", r.needs.map(function (n) { return LABELS.need[n]; }).join(", ")], ["Name", r.name], ["Email", r.email], ["WhatsApp", r.whatsapp], ["Country", r.country], ["Guests", String(r.guests)]];
    if (r.checkin) {
      out.push(["Check-in", fmtDate(r.checkin)], ["Check-out", fmtDate(r.checkout)], ["Nights", String(r.nights)], ["Houses", String(r.houses)]);
      out.push(["Estimated stay", peso(r.nights * r.houses * (cfg.ratePerHouse || 2400)) + " (to be confirmed)"]);
    }
    if (r.route) { out.push(["Tour route", LABELS.route[r.route]]); if (r.tourDate) out.push(["Tour date", fmtDate(r.tourDate)]); }
    if (r.service) { out.push(["Transfer", LABELS.service[r.service]], ["Travel date", fmtDate(r.transferDate)], ["Pickup point", r.pickup], ["Destination", r.destination]); }
    if (r.shootType) { out.push(["Photoshoot or filming", r.shootType]); if (r.shootDate) out.push(["Preferred date", fmtDate(r.shootDate)]); }
    if (r.message) out.push(["Message", r.message]);
    return out;
  }
  function formatMessage(r) {
    return "Hello Hiwang, I would like to request the following:\n\n" +
      rows(r).map(function (x) { return x[0] + ": " + x[1]; }).join("\n") +
      "\n\nI understand this is a request, not a confirmed booking, and that complete payment is required before booking confirmation. Payments are non-refundable, except in cases of major typhoons, earthquakes, landslides and wildfires.";
  }
  var channels = {
    whatsapp: function (r) { return "https://wa.me/" + cfg.whatsapp + "?text=" + encodeURIComponent(formatMessage(r)); },
    email: function (r) {
      var subject = "Booking request: " + r.needs.map(function (n) { return LABELS.need[n]; }).join(", ") + (r.checkin ? " (" + r.checkin + ")" : "") + " - " + r.name;
      return "mailto:" + cfg.email + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(formatMessage(r));
    }
  };

  /* ---------- Submit -> summary ---------- */
  var summary = document.getElementById("booking-summary");
  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var r = readRequest();
    var errors = validate(r);
    showErrors(errors);
    if (errors.length) return;
    adapter.checkAvailability(r).then(function () {
      var dl = document.getElementById("summary-list"); dl.innerHTML = "";
      rows(r).forEach(function (x) { var dt = document.createElement("dt"); dt.textContent = x[0]; var dd = document.createElement("dd"); dd.textContent = x[1]; dl.appendChild(dt); dl.appendChild(dd); });
      document.getElementById("send-whatsapp").href = channels.whatsapp(r);
      document.getElementById("send-email").href = channels.email(r);
      form.hidden = true; summary.hidden = false;
      summary.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
      summary.focus({ preventScroll: true });
    });
  });
  document.getElementById("edit-request").addEventListener("click", function () {
    summary.hidden = true; form.hidden = false; form.scrollIntoView({ block: "start" }); $("#f-name").focus({ preventScroll: true });
  });

  /* ---------- Prefill from links such as book.html?need=tour&route=1 ---------- */
  var q = new URLSearchParams(location.search);
  var need = q.get("need");
  if (need) { var box = form.querySelector('input[name="need"][value="' + need.replace(/[^a-z]/g, "") + '"]'); if (box) box.checked = true; }
  syncSections();
  if (q.get("route") && LABELS.route[q.get("route")]) $("#f-route").value = q.get("route");
  if (q.get("service") && LABELS.service[q.get("service")]) $("#f-service").value = q.get("service");
  form.addEventListener("change", function (ev) { if (ev.target.name === "need") syncSections(); });
})();
