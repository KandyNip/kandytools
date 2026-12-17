/* QR Code Generator — live preview + styled export via qr-code-styling */
(function () {
  "use strict";
  var U = window.tools;
  if (!U) return;

  var $ = function (id) {
    return document.getElementById(id);
  };

  var dataInput = $("qr-data"),
    sizeSelect = $("size-select"),
    ecSelect = $("ec-select"),
    formatSelect = $("format-select"),
    downloadBtn = $("download-btn"),
    previewContainer = $("qr-preview"),
    emptyState = $("qr-empty");

  var TEMPLATES = {
    classic: {
      dots: { color: "#1f2937", type: "square" },
      cornersSquare: { color: "#1f2937", type: "square" },
      cornersDot: { color: "#1f2937", type: "square" },
      background: { color: "#ffffff" }
    },
    rounded: {
      dots: { color: "#1f2937", type: "rounded" },
      cornersSquare: { color: "#1f2937", type: "extra-rounded" },
      cornersDot: { color: "#1f2937", type: "dot" },
      background: { color: "#ffffff" }
    },
    blue: {
      dots: { color: "#4f6df5", type: "rounded" },
      cornersSquare: { color: "#4f6df5", type: "extra-rounded" },
      cornersDot: { color: "#4f6df5", type: "dot" },
      background: { color: "#ffffff" }
    },
    gradient: {
      dots: {
        type: "rounded",
        gradient: {
          type: "linear",
          rotation: 135,
          colorStops: [
            { offset: 0, color: "#4f6df5" },
            { offset: 1, color: "#8b5cf6" }
          ]
        }
      },
      cornersSquare: { color: "#4f6df5", type: "extra-rounded" },
      cornersDot: { color: "#4f6df5", type: "dot" },
      background: { color: "#ffffff" }
    }
  };

  var template = "classic";
  var qr = null;
  var renderTimer = null;
  var lastData = "";

  function currentOptions() {
    var t = TEMPLATES[template] || TEMPLATES.classic;
    var size = parseInt(sizeSelect.value, 10);
    return {
      width: size,
      height: size,
      type: "canvas",
      data: dataInput.value.trim() || " ",
      image: undefined,
      margin: 6,
      qrOptions: { errorCorrectionLevel: ecSelect.value, typeNumber: 0 },
      dotsOptions: t.dots,
      cornersSquareOptions: t.cornersSquare,
      cornersDotOptions: t.cornersDot,
      backgroundOptions: t.background
    };
  }

  function render() {
    var data = dataInput.value.trim();
    if (!window.QRCodeStyling) {
      emptyState.classList.remove("hidden");
      emptyState.innerHTML = "<i data-lucide='alert-circle'></i>Library failed to load — check your connection.";
      U.renderIcons();
      downloadBtn.disabled = true;
      return;
    }
    downloadBtn.disabled = true;
    if (!data) {
      if (qr) {
        qr = null;
        previewContainer.innerHTML = "";
        previewContainer.appendChild(emptyState);
        emptyState.classList.remove("hidden");
      }
      return;
    }
    emptyState.classList.add("hidden");
    if (!qr) {
      qr = new QRCodeStyling(currentOptions());
      qr.append(previewContainer);
    } else {
      // incremental updates re-render in place
      qr.update({
        data: data,
        width: parseInt(sizeSelect.value, 10),
        height: parseInt(sizeSelect.value, 10),
        qrOptions: { errorCorrectionLevel: ecSelect.value, typeNumber: 0 }
      });
      var t = TEMPLATES[template] || TEMPLATES.classic;
      qr.update({
        dotsOptions: t.dots,
        cornersSquareOptions: t.cornersSquare,
        cornersDotOptions: t.cornersDot,
        backgroundOptions: t.background
      });
    }
    // give the render a tick before enabling download
    setTimeout(function () {
      downloadBtn.disabled = false;
    }, 60);
  }

  function scheduleRender() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(render, 160);
  }

  dataInput.addEventListener("input", scheduleRender);

  /* templates */
  document.querySelectorAll("#template-chips .chip").forEach(function (chip) {
    chip.addEventListener("click", function () {
      document.querySelectorAll("#template-chips .chip").forEach(function (c) {
        c.classList.remove("active");
      });
      chip.classList.add("active");
      template = chip.getAttribute("data-template");
      render();
    });
  });

  sizeSelect.addEventListener("change", render);
  ecSelect.addEventListener("change", render);

  downloadBtn.addEventListener("click", function () {
    if (!qr) return;
    var ext = formatSelect.value;
    try {
      qr.download({
        name: "qr-code",
        extension: ext
      });
      U.toast("Downloading " + ext.toUpperCase() + "…", "info");
    } catch (e) {
      U.toast("Export failed — try PNG instead", "error");
    }
  });

  /* init */
  render();

  /* ---------- related tools ---------- */
  if (U.TOOLS) {
    var host = document.querySelector("[data-related]");
    if (host) {
      var key = host.getAttribute("data-related");
      var html = "";
      U.TOOLS.forEach(function (t) {
        if (t.key === key) return;
        html +=
          '<a class="related-item" href="' + t.url + '">' +
          '<span class="ri-icon"><i data-lucide="' + t.icon + '"></i></span>' +
          '<span><span class="ri-name" style="display:block">' + t.name + '</span><span class="ri-desc">' + t.desc + "</span></span>" +
          "</a>";
      });
      host.innerHTML = html;
      U.renderIcons();
    }
  }
})();