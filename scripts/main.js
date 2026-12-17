/* tools. — shared shell: header / footer / helpers */
(function () {
  "use strict";

  var TOOLS = [
    { key: "image-compressor", name: "Image Compressor", desc: "Shrink images to a target size", url: "/image-compressor.html", icon: "image-down" },
    { key: "keygen", name: "Password Generator", desc: "Passwords, UUIDs & hashes, locally", url: "/password-generator.html", icon: "key-round" },
    { key: "csv-cleaner", name: "CSV Cleaner", desc: "Dedupe & tidy messy files", url: "/csv-cleaner.html", icon: "file-text" },
    { key: "pdf-tools", name: "PDF Tools", desc: "Merge, split, rotate, watermark", url: "/pdf-tools.html", icon: "files" },
    { key: "qr-generator", name: "QR Generator", desc: "Styled QR codes in seconds", url: "/qr-generator.html", icon: "qrcode" }
  ];

  function currentKey() {
    var seg = (location.pathname.split("/").pop() || "index.html").toLowerCase();
    for (var i = 0; i < TOOLS.length; i++) {
      if (seg === TOOLS[i].url.split("/").pop()) return TOOLS[i].key;
    }
    return "home";
  }

  function buildHeader() {
    var el = document.getElementById("site-header");
    if (!el) return;
    var active = currentKey();
    var nav = "";
    for (var i = 0; i < TOOLS.length; i++) {
      var t = TOOLS[i];
      var cls = "nav-link" + (active === t.key ? " active" : "");
      nav += '<a class="' + cls + '" href="' + t.url + '">' + t.name + "</a>";
    }
    el.innerHTML =
      '<div class="container header-inner">' +
      '<a class="brand" href="/" aria-label="tools. home">' +
      '<span class="brand-mark"><i data-lucide="wrench"></i></span>tools<span class="dot">.</span>' +
      "</a>" +
      '<nav class="main-nav" aria-label="Tools">' + nav + "</nav>" +
      '<a class="btn btn-primary btn-sm header-cta" href="/qr-generator.html">Try free</a>' +
      "</div>";
  }

  function buildFooter() {
    var el = document.getElementById("site-footer");
    if (!el) return;
    var links = "";
    for (var i = 0; i < TOOLS.length; i++) {
      links += '<a href="' + TOOLS[i].url + '">' + TOOLS[i].name + "</a>";
    }
    el.innerHTML =
      '<div class="container">' +
      '<div class="footer-grid">' +
      '<div class="footer-brand">' +
      '<a class="brand" href="/"><span class="brand-mark"><i data-lucide="wrench"></i></span>tools<span class="dot">.</span></a>' +
      "<p>Free tools that run in your browser. No uploads, no accounts, no tracking.</p>" +
      "</div>" +
      '<div class="footer-links">' + links + "</div>" +
      "</div>" +
      '<div class="footer-bottom">' +
      '<span class="privacy-note"><i data-lucide="shield-check"></i> All processing happens locally — files never leave your device.</span>' +
      '<span class="footer-legal"><a href="/about.html">About</a><span class="sep">·</span><a href="/privacy.html">Privacy</a><span class="sep">·</span><a href="/terms.html">Terms</a></span>' +
      "<span>© " + new Date().getFullYear() + " tools. &mdash; built for privacy</span>" +
      "</div>" +
      "</div>";
  }

  function renderIcons() {
    if (window.lucide && typeof window.lucide.createIcons === "function") {
      try {
        window.lucide.createIcons();
      } catch (err) {
        /* non-fatal */
      }
    }
  }

  function toast(message, type) {
    type = type || "info";
    var wrap = document.querySelector(".toast-wrap");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.className = "toast-wrap";
      document.body.appendChild(wrap);
    }
    var icons = { success: "check-circle-2", error: "alert-circle", info: "info" };
    var t = document.createElement("div");
    t.className = "toast " + type;
    t.innerHTML = '<i data-lucide="' + (icons[type] || "info") + '"></i><span>' + message + "</span>";
    wrap.appendChild(t);
    renderIcons();
    setTimeout(function () {
      t.classList.add("out");
      setTimeout(function () {
        if (t.parentNode) t.parentNode.removeChild(t);
      }, 220);
    }, 3400);
  }

  function formatBytes(bytes) {
    if (bytes === undefined || bytes === null) return "—";
    if (bytes < 1024) return bytes + " B";
    var units = ["KB", "MB", "GB"];
    var v = bytes / 1024;
    var i = 0;
    while (v >= 1024 && i < units.length - 1) {
      v /= 1024;
      i++;
    }
    return (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)) + " " + units[i];
  }

  function saveBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 5000);
  }

  /* render the related-tools grid from a [data-related] host (info pages) */
  function renderRelated(excludeKey) {
    var host = document.querySelector("[data-related]");
    if (!host || host.children.length) return;
    var html = "";
    TOOLS.forEach(function (t) {
      if (t.key === excludeKey) return;
      html +=
        '<a class="related-item" href="' + t.url + '">' +
        '<span class="ri-icon"><i data-lucide="' + t.icon + '"></i></span>' +
        '<span><span class="ri-name" style="display:block">' + t.name + "</span><span class=\"ri-desc\">" + t.desc + "</span></span>" +
        "</a>";
    });
    host.innerHTML = html;
    renderIcons();
  }

  window.tools = {
    TOOLS: TOOLS,
    toast: toast,
    formatBytes: formatBytes,
    saveBlob: saveBlob,
    renderIcons: renderIcons,
    renderRelated: renderRelated
  };

  /* script runs at end of body — DOM is ready */
  buildHeader();
  buildFooter();
  renderIcons();

  /* re-render icons after an extra tick (fonts/images settle) */
  setTimeout(renderIcons, 60);
})();