/* Runs before first paint: theme, language, and an early start on the file list. */
(function () {
  var d = document.documentElement, t, l;
  try {
    t = localStorage.getItem("sf_theme");
    l = localStorage.getItem("sf_lang");
  } catch (e) {}
  t = t || (window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  l = l || "fa";
  d.dataset.theme = t; d.lang = l; d.dir = l === "fa" ? "rtl" : "ltr";
  if (!/^#\/admin/.test(location.hash)) {
    try { window.__manifest = fetch("files.json", { cache: "no-cache" }); } catch (e) {}
  }
})();
