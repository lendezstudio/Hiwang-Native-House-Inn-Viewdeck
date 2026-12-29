/* Gallery category filter. Without JavaScript every category shows. */
(function () {
  var chips = document.querySelectorAll(".chip[data-filter]");
  var groups = document.querySelectorAll(".album-group");
  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      var f = chip.getAttribute("data-filter");
      chips.forEach(function (c) { c.setAttribute("aria-pressed", c === chip ? "true" : "false"); });
      groups.forEach(function (g) {
        var show = f === "all" || g.getAttribute("data-cat") === f;
        g.hidden = !show;
        if (show) g.querySelectorAll(".fade").forEach(function (el) { el.classList.add("in"); });
      });
    });
  });
})();
