/* Image Resizer — client-side high-quality resize via pica */
(function () {
  "use strict";
  var U = window.tools;
  if (!U) return;

  var $ = function (id) {
    return document.getElementById(id);
  };

  var zone = $("upload-zone"),
    pickBtn = $("pick-btn"),
    fileInput = $("file-input"),
    fileRow = $("file-row"),
    fileName = $("file-name"),
    fileMeta = $("file-meta"),
    fileRemove = $("file-remove");

  var presetSelect = $("preset-select"),
    customDims = $("custom-dims"),
    customW = $("custom-w"),
    customH = $("custom-h"),
    formatSelect = $("format-select"),
    resizeBtn = $("resize-btn");

  var resultBlock = $("result-block"),
    progressWrap = $("progress-wrap"),
    progressFill = $("progress-fill"),
    origImg = $("orig-img"),
    resizedImg = $("resized-img"),
    statOrigDims = $("stat-orig-dims"),
    statOrigSize = $("stat-orig-size"),
    statNewDims = $("stat-new-dims"),
    statNewSize = $("stat-new-size"),
    statMode = $("stat-mode"),
    statFormat = $("stat-format"),
    downloadBtn = $("download-btn"),
    resetBtn = $("reset-btn");

  var PRESETS = {
    "instagram-post": { w: 1080, h: 1080 },
    "instagram-story": { w: 1080, h: 1920 },
    "twitter-post": { w: 1200, h: 675 },
    "youtube-thumb": { w: 1280, h: 720 },
    "linkedin-banner": { w: 1584, h: 396 }
  };

  var currentFile = null,
    sourceImg = null,
    fitMode = "cover",
    format = "image/jpeg",
    resultBlob = null,
    resultName = "",
    resultDims = { w: 0, h: 0 };

  /* ---------- upload ---------- */

  function openPicker() {
    fileInput.click();
  }

  fileInput.addEventListener("change", function () {
    if (fileInput.files && fileInput.files[0]) setFile(fileInput.files[0]);
  });

  function setFile(file) {
    if (!/^image\//.test(file.type)) {
      U.toast("Please choose an image file", "error");
      return;
    }
    currentFile = file;
    fileName.textContent = file.name;
    fileRow.classList.remove("hidden");
    zone.classList.add("hidden");
    resultBlock.classList.add("hidden");
    resizeBtn.disabled = false;

    if (origImg.src) URL.revokeObjectURL(origImg.src);
    origImg.src = URL.createObjectURL(file);
    sourceImg = new Image();
    sourceImg.onload = function () {
      fileMeta.textContent = sourceImg.naturalWidth + " × " + sourceImg.naturalHeight + " px";
    };
    sourceImg.onerror = function () {
      U.toast("Could not decode this image", "error");
    };
    sourceImg.src = origImg.src;

    resultName = file.name.replace(/\.[^/.]+$/, "") + "-resized";
  }

  function clearFile() {
    currentFile = null;
    sourceImg = null;
    fileRow.classList.add("hidden");
    zone.classList.remove("hidden");
    resizeBtn.disabled = true;
    resultBlock.classList.add("hidden");
    if (origImg.src) URL.revokeObjectURL(origImg.src);
    origImg.src = "";
  }

  fileRemove.addEventListener("click", clearFile);
  zone.addEventListener("click", openPicker);
  pickBtn.addEventListener("click", function (e) {
    e.stopPropagation();
    openPicker();
  });

  ["dragenter", "dragover"].forEach(function (ev) {
    zone.addEventListener(ev, function (e) {
      e.preventDefault();
      zone.classList.add("dragover");
    });
  });
  ["dragleave", "drop"].forEach(function (ev) {
    zone.addEventListener(ev, function (e) {
      e.preventDefault();
      zone.classList.remove("dragover");
    });
  });
  zone.addEventListener("drop", function (e) {
    var f = e.dataTransfer.files && e.dataTransfer.files[0];
    if (f && /^image\//.test(f.type)) setFile(f);
    else U.toast("Please drop an image file", "error");
  });

  /* ---------- settings ---------- */

  presetSelect.addEventListener("change", function () {
    toggleCustom();
  });

  function toggleCustom() {
    customDims.classList.toggle("hidden", presetSelect.value !== "custom");
  }

  document.querySelectorAll("#fit-seg .seg-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.querySelectorAll("#fit-seg .seg-btn").forEach(function (b) {
        b.classList.remove("active");
      });
      btn.classList.add("active");
      fitMode = btn.getAttribute("data-fit");
    });
  });

  formatSelect.addEventListener("change", function () {
    format = formatSelect.value;
  });

  function targetDims() {
    if (presetSelect.value === "custom") {
      var w = parseInt(customW.value, 10);
      var h = parseInt(customH.value, 10);
      if (isNaN(w) || isNaN(h) || w < 8 || h < 8) return null;
      return { w: Math.min(w, 8192), h: Math.min(h, 8192) };
    }
    return PRESETS[presetSelect.value];
  }

  /* ---------- resize ---------- */

  resizeBtn.addEventListener("click", function () {
    if (!currentFile || !sourceImg || !window.pica) {
      if (!window.pica) U.toast("pica library failed to load — check your connection", "error");
      return;
    }
    var t = targetDims();
    if (!t) {
      U.toast("Enter valid width and height", "error");
      return;
    }
    runResize(t);
  });

  function setProgress(p) {
    progressFill.style.width = p + "%";
  }

  function runResize(t) {
    resizeBtn.disabled = true;
    progressWrap.classList.remove("hidden");
    setProgress(10);
    var timer = setInterval(function () {
      var w = parseFloat(progressFill.style.width) || 0;
      if (w < 85) setProgress(Math.min(85, w + (85 - w) * 0.15));
    }, 110);

    var sw = sourceImg.naturalWidth,
      sh = sourceImg.naturalHeight;
    var picaInstance;
    try {
      picaInstance = window.pica({ features: ["js", "wasm", "ww"] });
    } catch (e) {
      picaInstance = window.pica();
    }

    var srcCanvas = document.createElement("canvas");
    var outCanvas = document.createElement("canvas");
    outCanvas.width = t.w;
    outCanvas.height = t.h;
    var ctx = outCanvas.getContext("2d");

    var work;
    if (fitMode === "exact") {
      srcCanvas.width = sw;
      srcCanvas.height = sh;
      srcCanvas.getContext("2d").drawImage(sourceImg, 0, 0);
      work = picaInstance.resize(srcCanvas, outCanvas, { quality: 3, unsharpAmount: 90, unsharpRadius: 0.6 });
    } else if (fitMode === "cover") {
      var scale = Math.max(t.w / sw, t.h / sh);
      var cw = t.w / scale,
        ch = t.h / scale;
      srcCanvas.width = Math.max(1, Math.round(cw));
      srcCanvas.height = Math.max(1, Math.round(ch));
      srcCanvas.getContext("2d").drawImage(sourceImg, (sw - srcCanvas.width) / 2, (sh - srcCanvas.height) / 2, srcCanvas.width, srcCanvas.height);
      work = picaInstance.resize(srcCanvas, outCanvas, { quality: 3, unsharpAmount: 90, unsharpRadius: 0.6 });
    } else {
      // contain
      var sc = Math.min(t.w / sw, t.h / sh);
      var fw = Math.max(1, Math.round(sw * sc));
      var fh = Math.max(1, Math.round(sh * sc));
      srcCanvas.width = sw;
      srcCanvas.height = sh;
      srcCanvas.getContext("2d").drawImage(sourceImg, 0, 0);
      var fitCanvas = document.createElement("canvas");
      fitCanvas.width = fw;
      fitCanvas.height = fh;
      work = picaInstance.resize(srcCanvas, fitCanvas, { quality: 3, unsharpAmount: 90, unsharpRadius: 0.6 }).then(function () {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, t.w, t.h);
        ctx.drawImage(fitCanvas, Math.round((t.w - fw) / 2), Math.round((t.h - fh) / 2));
        return outCanvas;
      });
    }

    work
      .then(function () {
        return canvasToBlob(outCanvas, format, 0.92);
      })
      .then(function (blob) {
        clearInterval(timer);
        setProgress(100);
        showResult(blob, t);
      })
      .catch(function (err) {
        clearInterval(timer);
        resizeBtn.disabled = false;
        progressWrap.classList.add("hidden");
        U.toast("Resize failed: " + (err && err.message ? err.message : "canvas error"), "error");
      });
  }

  function canvasToBlob(canvas, type, quality) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(
        function (b) {
          if (b) resolve(b);
          else reject(new Error("toBlob failed"));
        },
        type,
        quality
      );
    });
  }

  function extForType(t) {
    if (t === "image/png") return "png";
    if (t === "image/webp") return "webp";
    return "jpg";
  }

  function showResult(blob, t) {
    resultBlob = blob;
    resultDims = t;
    var base = currentFile.name.replace(/\.[^/.]+$/, "");
    resultName = base + "-resized." + extForType(format);

    if (resizedImg.src) URL.revokeObjectURL(resizedImg.src);
    resizedImg.src = URL.createObjectURL(blob);

    statOrigDims.textContent = sourceImg.naturalWidth + " × " + sourceImg.naturalHeight;
    statOrigSize.textContent = U.formatBytes(currentFile.size);
    statNewDims.textContent = t.w + " × " + t.h;
    statNewSize.textContent = U.formatBytes(blob.size);
    statMode.textContent = fitMode === "cover" ? "Cover crop" : fitMode === "contain" ? "Contain fit" : "Exact stretch";
    statFormat.textContent = extForType(format).toUpperCase();

    progressWrap.classList.add("hidden");
    resultBlock.classList.remove("hidden");
    resizeBtn.disabled = false;
    resultBlock.scrollIntoView({ behavior: "smooth", block: "nearest" });
    U.toast("Resized to " + t.w + " × " + t.h, "success");
  }

  downloadBtn.addEventListener("click", function () {
    if (resultBlob) U.saveBlob(resultBlob, resultName);
  });

  resetBtn.addEventListener("click", function () {
    clearFile();
    resultBlock.classList.add("hidden");
    fileInput.value = "";
  });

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