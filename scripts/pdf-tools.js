/* PDF Tools — merge / split / rotate / watermark via pdf-lib */
(function () {
  "use strict";
  var U = window.tools;
  if (!U) return;

  var $ = function (id) {
    return document.getElementById(id);
  };

  var PDFLib = window.PDFLib;

  /* ---------- nodes ---------- */
  var zone = $("upload-zone"),
    pickBtn = $("pick-btn"),
    fileInput = $("file-input"),
    fileRowsEl = $("file-rows"),
    uploadTitle = $("upload-title"),
    uploadHint = $("upload-hint");

  var mergeInfo = $("merge-info"),
    splitInfo = $("split-info"),
    rotateInfo = $("rotate-info"),
    watermarkInfo = $("watermark-info");

  var mergeBtn = $("merge-btn"),
    splitBtn = $("split-btn"),
    rotateBtn = $("rotate-btn"),
    watermarkBtn = $("watermark-btn"),
    clearFilesBtn = $("clear-files-btn");

  var resultBlock = $("result-block"),
    resultName = $("result-name"),
    resultMeta = $("result-meta"),
    downloadBtn = $("download-btn"),
    resetBtn = $("reset-btn");

  /* ---------- state ---------- */
  var mode = "merge";
  var mergeFiles = []; // for merge
  var currentFile = null; // for split / rotate / watermark
  var totalPages = 0;
  var outputBlob = null;
  var outputName = "";

  var MODE_INFO = {
    merge: { title: "Add PDFs to merge", hint: "Pick two or more PDFs to combine into one", accept: "multiple" },
    split: { title: "Upload a PDF to split", hint: "Pick one PDF, then choose the page range to extract", accept: "single" },
    rotate: { title: "Upload a PDF to rotate", hint: "Pick one PDF, then choose an angle and page range", accept: "single" },
    watermark: { title: "Upload a PDF to watermark", hint: "Pick one PDF, then style your watermark text", accept: "single" }
  };

  function setMode(m) {
    mode = m;
    document.querySelectorAll("#op-tabs .seg-btn").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-mode") === m);
    });
    document.querySelectorAll("[data-op-content]").forEach(function (el) {
      el.classList.toggle("active", el.getAttribute("data-op-content") === m);
    });
    var info = MODE_INFO[m];
    uploadTitle.textContent = info.title;
    uploadHint.textContent = info.hint;
    fileInput.multiple = info.accept === "multiple";
    if (m === "merge" && mergeFiles.length) renderFileRows();
    else if (m !== "merge" && mergeFiles.length) {
      // reuse the first picked file for single-file ops
      currentFile = mergeFiles[0];
      renderFileRows();
    }
    if (m !== "merge") {
      if (!currentFile && mergeFiles.length) currentFile = mergeFiles[0];
      if (currentFile) loadPageCount();
      else totalPages = 0;
    }
    updateStates();
  }

  document.querySelectorAll("#op-tabs .seg-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      setMode(btn.getAttribute("data-mode"));
    });
  });

  /* ---------- files ---------- */

  function openPicker() {
    fileInput.click();
  }

  fileInput.addEventListener("change", function () {
    var files = fileInput.files ? Array.prototype.slice.call(fileInput.files) : [];
    if (!files.length) return;
    if (mode === "merge") {
      mergeFiles = mergeFiles.concat(files);
    } else {
      mergeFiles = [];
      currentFile = files[0];
    }
    loadPageCount();
    renderFileRows();
    fileInput.value = "";
  });

  function loadPageCount() {
    var target = mode === "merge" ? null : currentFile;
    if (!target) {
      totalPages = 0;
      updateStates();
      return;
    }
    target.arrayBuffer().then(function (buf) {
      return PDFLib.PDFDocument.load(buf, { ignoreEncryption: true });
    }).then(function (doc) {
      totalPages = doc.getPageCount();
      updateStates();
    }).catch(function () {
      totalPages = 0;
      updateStates();
      if (currentFile) U.toast("Could not read this PDF (maybe it's encrypted)", "error");
    });
  }

  function renderFileRows() {
    var list = mode === "merge" ? mergeFiles : currentFile ? [currentFile] : [];
    if (!list.length) {
      fileRowsEl.classList.add("hidden");
      fileRowsEl.innerHTML = "";
      updateStates();
      return;
    }
    fileRowsEl.classList.remove("hidden");
    var html = "";
    var sizeLabel = mode === "merge" ? "file " + list.length + " of " + list.length : "document";
    list.forEach(function (f, i) {
      html +=
        '<div class="file-row">' +
        '<span class="fr-icon"><i data-lucide="file-text"></i></span>' +
        '<div class="fr-main">' +
        '<div class="fr-name">' + escapeHtml(f.name) + "</div>" +
        '<div class="fr-meta">' + sizeLabel + (i === 0 ? " · primary" : "") + " · " + U.formatBytes(f.size) + "</div>" +
        "</div>" +
        '<button class="fr-remove" data-remove-index="' + i + '" title="Remove file"><i data-lucide="x"></i></button>' +
        "</div>";
    });
    fileRowsEl.innerHTML = html;
    fileRowsEl.querySelectorAll("[data-remove-index]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = parseInt(btn.getAttribute("data-remove-index"), 10);
        if (mode === "merge") {
          mergeFiles.splice(idx, 1);
          currentFile = null;
        } else {
          currentFile = null;
          mergeFiles = [];
        }
        totalPages = 0;
        renderFileRows();
      });
    });
    U.renderIcons();
    updateStates();
  }

  function escapeHtml(s) {
    var d = document.createElement("div");
    d.textContent = s;
    return d.innerHTML;
  }

  function updateStates() {
    var hasMerge = mergeFiles.length >= 2;
    var hasSingle = !!currentFile;
    mergeBtn.disabled = !hasMerge;
    splitBtn.disabled = !hasSingle;
    rotateBtn.disabled = !hasSingle;
    watermarkBtn.disabled = !hasSingle;

    mergeInfo.textContent = mergeFiles.length
      ? mergeFiles.length + " file(s) · order follows the list"
      : "0 files · order follows the list";
    splitInfo.textContent = hasSingle ? totalPages + " pages detected" : "No document loaded";
    rotateInfo.textContent = hasSingle ? totalPages + " pages detected" : "No document loaded";
    watermarkInfo.textContent = hasSingle ? totalPages + " pages will be watermarked" : "No document loaded";
  }

  clearFilesBtn.addEventListener("click", function () {
    mergeFiles = [];
    currentFile = null;
    totalPages = 0;
    renderFileRows();
  });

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
    var files = e.dataTransfer.files ? Array.prototype.slice.call(e.dataTransfer.files) : [];
    var pdfs = files.filter(function (f) {
      return /\.pdf$/i.test(f.name) || f.type === "application/pdf";
    });
    if (!pdfs.length) {
      U.toast("Please drop PDF files", "error");
      return;
    }
    if (mode === "merge") {
      mergeFiles = mergeFiles.concat(pdfs);
    } else {
      mergeFiles = [];
      currentFile = pdfs[0];
      totalPages = 0;
    }
    loadPageCount();
    renderFileRows();
  });

  /* ---------- helpers ---------- */

  function parseRanges(str, total) {
    var out = {};
    str.split(/[,;\s]+/).forEach(function (part) {
      part = part.trim();
      if (!part) return;
      var m = part.match(/^(\d+)\s*-\s*(\d+)$/);
      if (m) {
        var a = parseInt(m[1], 10);
        var b = parseInt(m[2], 10);
        if (a > b) {
          var t = a;
          a = b;
          b = t;
        }
        for (var p = a; p <= b; p++) if (p >= 1 && p <= total) out[p] = true;
      } else {
        var n = parseInt(part, 10);
        if (!isNaN(n) && n >= 1 && n <= total) out[n] = true;
      }
    });
    return Object.keys(out).map(Number).sort(function (x, y) {
      return x - y;
    });
  }

  function setBusy(btn, busy) {
    btn.disabled = busy;
    if (busy) btn.setAttribute("data-loading", "1");
    else btn.removeAttribute("data-loading");
  }

  function bytesToBlob(bytes) {
    return new Blob([bytes], { type: "application/pdf" });
  }

  function showResult(blob, name, meta) {
    outputBlob = blob;
    outputName = name;
    resultName.textContent = name;
    resultMeta.textContent = meta;
    resultBlock.classList.remove("hidden");
    resultBlock.scrollIntoView({ behavior: "smooth", block: "nearest" });
    U.toast("PDF ready: " + name, "success");
  }

  /* ---------- merge ---------- */

  mergeBtn.addEventListener("click", function () {
    if (!PDFLib) return libraryMissing();
    if (mergeFiles.length < 2) return;
    var btn = mergeBtn;
    setBusy(btn, true);
    PDFLib.PDFDocument.create()
      .then(function (out) {
        var chain = Promise.resolve();
        var count = 0;
        mergeFiles.forEach(function (f) {
          chain = chain
            .then(function () {
              return f.arrayBuffer();
            })
            .then(function (buf) {
              return PDFLib.PDFDocument.load(buf, { ignoreEncryption: true });
            })
            .then(function (src) {
              var pages = out.copyPages(src, src.getPageIndices());
              pages.forEach(function (p) {
                out.addPage(p);
              });
              count += pages.length;
            });
        });
        return chain.then(function () {
          if (!count) throw new Error("No pages readable");
          return out.save();
        }).then(function (bytes) {
          showResult(bytesToBlob(bytes), "merged.pdf", mergeFiles.length + " files · " + count + " pages · " + U.formatBytes(bytes.length));
        });
      })
      .catch(function (err) {
        U.toast("Merge failed: " + (err && err.message ? err.message : "unknown"), "error");
      })
      .finally(function () {
        setBusy(btn, false);
      });
  });

  /* ---------- split ---------- */

  splitBtn.addEventListener("click", function () {
    if (!PDFLib) return libraryMissing();
    if (!currentFile) return;
    var range = $("split-range").value;
    var btn = splitBtn;
    setBusy(btn, true);
    currentFile
      .arrayBuffer()
      .then(function (buf) {
        return PDFLib.PDFDocument.load(buf, { ignoreEncryption: true });
      })
      .then(function (src) {
        var total = src.getPageCount();
        var pages = parseRanges(range, total);
        if (!pages.length) throw new Error("No valid pages in range (1-" + total + ")");
        return PDFLib.PDFDocument.create().then(function (out) {
          return out.copyPages(src, pages.map(function (p) {
            return p - 1;
          })).then(function (copied) {
            copied.forEach(function (p) {
              out.addPage(p);
            });
            return out.save();
          }).then(function (bytes) {
            showResult(bytesToBlob(bytes), "extracted-pages.pdf", "pages " + pages.join(",") + " · " + U.formatBytes(bytes.length));
          });
        });
      })
      .catch(function (err) {
        U.toast("Split failed: " + (err && err.message ? err.message : "check your range"), "error");
      })
      .finally(function () {
        setBusy(btn, false);
      });
  });

  /* ---------- rotate ---------- */

  $("rotate-target").addEventListener("change", function () {
    $("rotate-range-wrap").classList.toggle("hidden", this.value !== "range");
  });

  rotateBtn.addEventListener("click", function () {
    if (!PDFLib) return libraryMissing();
    if (!currentFile) return;
    var angle = parseInt($("rotate-angle").value, 10);
    var target = $("rotate-target").value;
    var rangeStr = $("rotate-range").value;
    var btn = rotateBtn;
    setBusy(btn, true);
    currentFile
      .arrayBuffer()
      .then(function (buf) {
        return PDFLib.PDFDocument.load(buf, { ignoreEncryption: true });
      })
      .then(function (src) {
        var total = src.getPageCount();
        var targets = target === "all" ? allPages(total) : parseRanges(rangeStr, total);
        if (!targets.length) throw new Error("No valid pages");
        targets.forEach(function (p) {
          var page = src.getPage(p - 1);
          var cur = (page.getRotation().angle || 0) % 360;
          var isLandscape = page.getWidth() > page.getHeight();
          page.setRotation(PDFLib.degrees((cur + angle + (isLandscape ? 0 : 0)) % 360));
        });
        return src.save().then(function (bytes) {
          showResult(bytesToBlob(bytes), "rotated.pdf", targets.length + " page(s) · +" + angle + "° · " + U.formatBytes(bytes.length));
        });
      })
      .catch(function (err) {
        U.toast("Rotate failed: " + (err && err.message ? err.message : "unknown"), "error");
      })
      .finally(function () {
        setBusy(btn, false);
      });
  });

  function allPages(total) {
    var arr = [];
    for (var i = 1; i <= total; i++) arr.push(i);
    return arr;
  }

  /* ---------- watermark ---------- */

  function bindRange(id, outId, suffix) {
    var el = $(id);
    var out = $(outId);
    var sync = function () {
      out.textContent = el.value + (suffix || "");
    };
    el.addEventListener("input", sync);
    sync();
  }
  bindRange("wm-size", "wm-size-out", " px");
  bindRange("wm-opacity", "wm-op-out", "%");
  bindRange("wm-size", "wm-size-val", " px");
  bindRange("wm-opacity", "wm-op-val", "%");

  watermarkBtn.addEventListener("click", function () {
    if (!PDFLib) return libraryMissing();
    if (!currentFile) return;
    var text = $("wm-text").value.trim();
    if (!text) {
      U.toast("Enter some watermark text first", "error");
      return;
    }
    var size = parseInt($("wm-size").value, 10);
    var opacity = parseInt($("wm-opacity").value, 10) / 100;
    var angle = parseFloat($("wm-angle").value);
    var btn = watermarkBtn;
    setBusy(btn, true);
    currentFile
      .arrayBuffer()
      .then(function (buf) {
        return PDFLib.PDFDocument.load(buf, { ignoreEncryption: true });
      })
      .then(function (src) {
        return src.embedFont(PDFLib.StandardFonts.Helvetica).then(function (font) {
          var pages = src.getPages();
          pages.forEach(function (page) {
            var w = page.getWidth();
            var h = page.getHeight();
            var tw = font.widthOfTextAtSize(text, size);
            var x = (w - tw) / 2;
            var y = h / 2 - size / 2;
            page.drawText(text, {
              x: x,
              y: y,
              size: size,
              font: font,
              color: PDFLib.rgb(0.42, 0.47, 0.58),
              opacity: opacity,
              rotate: PDFLib.degrees(angle)
            });
          });
          return src.save().then(function (bytes) {
            showResult(bytesToBlob(bytes), "watermarked.pdf", pages.length + " page(s) · " + U.formatBytes(bytes.length));
          });
        });
      })
      .catch(function (err) {
        U.toast("Watermark failed: " + (err && err.message ? err.message : "unknown"), "error");
      })
      .finally(function () {
        setBusy(btn, false);
      });
  });

  function libraryMissing() {
    U.toast("pdf-lib failed to load — check your connection", "error");
  }

  /* ---------- result ---------- */

  downloadBtn.addEventListener("click", function () {
    if (outputBlob) U.saveBlob(outputBlob, outputName);
  });

  resetBtn.addEventListener("click", function () {
    mergeFiles = [];
    currentFile = null;
    totalPages = 0;
    outputBlob = null;
    fileRowsEl.classList.add("hidden");
    fileRowsEl.innerHTML = "";
    resultBlock.classList.add("hidden");
    fileInput.value = "";
    updateStates();
  });

  setMode("merge");
  updateStates();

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