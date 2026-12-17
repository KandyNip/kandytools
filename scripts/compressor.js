/* Image Compressor — client-side iterative compression */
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
    fileSize = $("file-size"),
    fileRemove = $("file-remove");

  var customField = $("custom-field"),
    customKb = $("custom-kb"),
    formatSelect = $("format-select"),
    compressBtn = $("compress-btn");

  var resultBlock = $("result-block"),
    progressWrap = $("progress-wrap"),
    progressFill = $("progress-fill"),
    origImg = $("orig-img"),
    compImg = $("comp-img"),
    statOrig = $("stat-orig"),
    statComp = $("stat-comp"),
    statReduction = $("stat-reduction"),
    statTarget = $("stat-target"),
    downloadBtn = $("download-btn"),
    resetBtn = $("reset-btn");

  var currentFile = null;
  var compressedBlob = null;
  var compressedName = "";
  var targetKb = 200;
  var activePreset = null;

  /* ---------- upload ---------- */

  function openPicker() {
    fileInput.click();
  }

  fileInput.addEventListener("change", function () {
    if (fileInput.files && fileInput.files[0]) setFile(fileInput.files[0]);
  });

  function setFile(file) {
    currentFile = file;
    fileName.textContent = file.name;
    fileSize.textContent = U.formatBytes(file.size);
    fileRow.classList.remove("hidden");
    zone.classList.add("hidden");
    compressBtn.disabled = false;
    resultBlock.classList.add("hidden");
    compressedBlob = null;
    origImg.src = URL.createObjectURL(file);
    var ext = file.name.split(".").pop() || "image";
    compressedName = file.name.replace(/\.[^/.]+$/, "") + "-compressed." + ext;
  }

  function clearFile() {
    currentFile = null;
    fileRow.classList.add("hidden");
    zone.classList.remove("hidden");
    compressBtn.disabled = true;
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

  /* drag & drop */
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
    if (f && /^image\/(jpeg|png|webp)/.test(f.type)) setFile(f);
    else U.toast("Please drop a JPG, PNG or WebP image", "error");
  });

  /* ---------- target presets ---------- */

  document.querySelectorAll("#target-chips .chip").forEach(function (chip) {
    chip.addEventListener("click", function () {
      setActiveChip(chip);
      var kb = chip.getAttribute("data-kb");
      if (kb === "custom") {
        customField.classList.remove("hidden");
        customKb.focus();
        var val = parseInt(customKb.value, 10);
        if (val > 0) targetKb = val;
      } else {
        customField.classList.add("hidden");
        targetKb = parseInt(kb, 10);
      }
      if (isValidTarget()) tryEnable();
    });
  });

  customKb.addEventListener("input", function () {
    var val = parseInt(customKb.value, 10);
    if (!isNaN(val) && val > 0) {
      targetKb = val;
      tryEnable();
    }
  });

  function setActiveChip(chip) {
    document.querySelectorAll("#target-chips .chip").forEach(function (c) {
      c.classList.remove("active");
    });
    chip.classList.add("active");
    activePreset = chip;
  }

  function isValidTarget() {
    return targetKb >= 10 && targetKb <= 8192;
  }

  function tryEnable() {
    compressBtn.disabled = !currentFile;
  }

  /* ---------- compress ---------- */

  compressBtn.addEventListener("click", function () {
    if (!currentFile) return;
    if (!window.imageCompression) {
      U.toast("Compression library failed to load — check your connection", "error");
      return;
    }
    runCompress();
  });

  function setProgress(p) {
    progressFill.style.width = p + "%";
  }

  function runCompress() {
    compressBtn.disabled = true;
    progressWrap.classList.remove("hidden");
    setProgress(8);
    var timer = setInterval(function () {
      var w = parseFloat(progressFill.style.width) || 0;
      if (w < 88) setProgress(Math.min(88, w + (88 - w) * 0.12));
    }, 120);

    var fileType = formatSelect.value === "orig" ? undefined : formatSelect.value;
    var opts = {
      maxSizeMB: targetKb / 1024,
      maxIteration: 30,
      initialQuality: 0.92,
      useWebWorker: true,
      alwaysKeepResolution: true
    };
    if (fileType) opts.fileType = fileType;

    // if target is >= original size, skip waiting for iterations to save time
    if (currentFile.size / 1024 <= targetKb) {
      opts.maxSizeMB = Math.max((currentFile.size / 1024) * 1.01, 0.01);
    }

    window
      .imageCompression(currentFile, opts)
      .then(function (blob) {
        clearInterval(timer);
        setProgress(100);
        showResult(blob);
      })
      .catch(function (err) {
        clearInterval(timer);
        compressBtn.disabled = false;
        progressWrap.classList.add("hidden");
        U.toast("Compression failed: " + (err && err.message ? err.message : "unknown error"), "error");
      });
  }

  function extForType(type) {
    if (!type) return "jpg";
    if (type === "image/png") return "png";
    if (type === "image/webp") return "webp";
    return "jpg";
  }

  function showResult(blob) {
    compressedBlob = blob;
    compressedName = currentFile.name.replace(/\.[^/.]+$/, "") + "-compressed." + extForType(blob.type || "image/jpeg");

    var before = currentFile.size;
    var after = blob.size;
    var pct = before > 0 ? Math.max(0, Math.round((1 - after / before) * 100)) : 0;

    if (after > targetKb * 1024) {
      U.toast("Couldn't reach " + targetKb + " KB with this format — try WebP/JPEG or a larger target", "info");
    } else {
      U.toast("Compressed to " + U.formatBytes(after), "success");
    }

    if (compImg.src) URL.revokeObjectURL(compImg.src);
    compImg.src = URL.createObjectURL(blob);

    statOrig.textContent = U.formatBytes(before);
    statComp.textContent = U.formatBytes(after);
    statReduction.textContent = pct + "%";
    statTarget.textContent = "target " + targetKb + " KB";

    progressWrap.classList.add("hidden");
    resultBlock.classList.remove("hidden");
    compressBtn.disabled = false;
    resultBlock.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  downloadBtn.addEventListener("click", function () {
    if (compressedBlob) U.saveBlob(compressedBlob, compressedName);
  });

  resetBtn.addEventListener("click", function () {
    clearFile();
    resultBlock.classList.add("hidden");
    fileInput.value = "";
  });

  /* ---------- shared: related tools ---------- */
  if (window.tools && U.TOOLS) {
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