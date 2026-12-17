/* CSV Cleaner — client-side parsing & cleanup via PapaParse */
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

  var cleanBtn = $("clean-btn"),
    delimiterSelect = $("delimiter-select");

  var resultBlock = $("result-block"),
    statBefore = $("stat-before"),
    statAfter = $("stat-after"),
    statRemoved = $("stat-removed"),
    statRemovedDetail = $("stat-removed-detail"),
    previewBody = $("preview-body"),
    previewCount = $("preview-count"),
    downloadBtn = $("download-btn"),
    resetBtn = $("reset-btn");

  var currentFile = null;
  var cleanedData = null;
  var stats = null;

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
    fileRow.classList.remove("hidden");
    zone.classList.add("hidden");
    cleanBtn.disabled = false;
    resultBlock.classList.add("hidden");
    fileMeta.textContent = U.formatBytes(file.size);
  }

  function clearFile() {
    currentFile = null;
    fileRow.classList.add("hidden");
    zone.classList.remove("hidden");
    cleanBtn.disabled = true;
    resultBlock.classList.add("hidden");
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
    if (f) setFile(f);
  });

  /* ---------- read & parse ---------- */

  function readText(file) {
    return file.arrayBuffer().then(function (buf) {
      var fixEncoding = $("opt-encoding").checked;
      var str;
      if (fixEncoding) {
        // 1) try strict-ish UTF-8
        str = new TextDecoder("utf-8", { fatal: false }).decode(buf);
        // detect mojibake: many U+FFFD or C1 control chars -> try windows-1252
        var bad = 0;
        for (var i = 0; i < str.length; i++) {
          var c = str.charCodeAt(i);
          if (c === 0xfffd) bad++;
          else if ((c >= 0x80 && c <= 0x9f) || (c === 0x85)) bad++;
          if (bad > 3) break;
        }
        if (bad > 0) {
          str = new TextDecoder("windows-1252").decode(buf);
        }
      } else {
        str = new TextDecoder("utf-8", { fatal: false }).decode(buf);
      }
      str = str.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
      return str;
    });
  }

  function detectDelimiter(text) {
    var first = text.slice(0, 12000);
    var counts = { ",": 0, ";": 0, "\t": 0, "|": 0 };
    ["\t", ";", "|", ","].forEach(function (d) {
      var inQ = false,
        n = 0;
      for (var i = 0; i < first.length; i++) {
        var ch = first[i];
        if (ch === '"') inQ = !inQ;
        else if (ch === d && !inQ) n++;
      }
      counts[d] = n;
    });
    var best = ",",
      max = -1;
    ["\t", ";", "|", ","].forEach(function (d) {
      if (counts[d] > max) {
        max = counts[d];
        best = d;
      }
    });
    return best;
  }

  function parseWith(text, delimiter) {
    var res = Papa.parse(text, {
      delimiter: delimiter,
      skipEmptyLines: false,
      quoteChar: '"',
      dynamicTyping: false
    });
    return res.data;
  }

  /* ---------- cleanup pipeline ---------- */

  function isRowEmpty(row) {
    return row.every(function (cell) {
      return cell === undefined || cell === null || String(cell).trim() === "";
    });
  }

  function cleanRows(grid, opts) {
    if (!grid.length) return { data: [], stats: emptyStats() };
    var header = grid[0];
    var rows = grid.slice(1);

    var beforeTotal = grid.length;
    var removedEmpty = 0,
      removedDup = 0;

    if (opts.trim) {
      header = header.map(trimCell);
      rows = rows.map(function (r) {
        return r.map(trimCell);
      });
    }

    if (opts.emptyRow) {
      var kept = [];
      rows.forEach(function (r) {
        if (isRowEmpty(r)) removedEmpty++;
        else kept.push(r);
      });
      rows = kept;
    }

    if (opts.dup) {
      var seen = {};
      var deduped = [];
      rows.forEach(function (r) {
        var key = r.map(function (c) {
          return c === undefined || c === null ? "" : String(c);
        }).join("\u0000");
        if (seen[key]) removedDup++;
        else {
          seen[key] = true;
          deduped.push(r);
        }
      });
      rows = deduped;
    }

    var removedCols = 0;
    var grid2 = [header].concat(rows);
    if (opts.emptyCol) {
      var colCount = Math.max.apply(null, grid2.map(function (r) {
        return r.length;
      }));
      var keepIdx = [];
      for (var c = 0; c < colCount; c++) {
        var allEmpty = grid2.every(function (r) {
          var cell = r[c];
          return cell === undefined || cell === null || String(cell).trim() === "";
        });
        if (allEmpty) removedCols++;
        else keepIdx.push(c);
      }
      grid2 = grid2.map(function (r) {
        return keepIdx.map(function (i) {
          return r[i];
        });
      });
    }

    return {
      data: grid2,
      stats: {
        before: beforeTotal,
        after: grid2.length,
        removedDup: removedDup,
        removedEmpty: removedEmpty,
        removedCols: removedCols
      }
    };
  }

  function trimCell(cell) {
    if (cell === undefined || cell === null) return "";
    var s = String(cell);
    return s.trim().length ? s.trim() : s;
  }

  function emptyStats() {
    return { before: 0, after: 0, removedDup: 0, removedEmpty: 0, removedCols: 0 };
  }

  /* ---------- run ---------- */

  cleanBtn.addEventListener("click", function () {
    if (!currentFile || !window.Papa) {
      if (!window.Papa) U.toast("PapaParse failed to load — check your connection", "error");
      return;
    }
    cleanBtn.disabled = true;
    var label = cleanBtn.querySelector(".btn-label");
    if (label) cleanBtn.setAttribute("data-loading", "1");

    readText(currentFile)
      .then(function (text) {
        var delimiter = detectDelimiter(text);
        var grid = parseWith(text, delimiter);
        if (grid.length === 1 && isRowEmpty(grid[0])) {
          throw new Error("No rows found");
        }
        var opts = {
          trim: $("opt-trim").checked,
          emptyRow: $("opt-empty-row").checked,
          dup: $("opt-dup").checked,
          emptyCol: $("opt-empty-col").checked
        };
        var out = cleanRows(grid, opts);
        stats = out.stats;
        cleanedData = out.data;
        showResult(cleanedData, stats);
      })
      .catch(function (err) {
        U.toast("Could not parse file: " + (err && err.message ? err.message : "unknown"), "error");
      })
      .finally(function () {
        cleanBtn.disabled = false;
        cleanBtn.removeAttribute("data-loading");
      });
  });

  function showResult(data, st) {
    statBefore.textContent = st.before;
    statAfter.textContent = st.after;
    var removed = st.removedDup + st.removedEmpty + st.removedCols;
    statRemoved.textContent = removed;
    var parts = [];
    if (st.removedDup) parts.push(st.removedDup + " duplicate rows");
    if (st.removedEmpty) parts.push(st.removedEmpty + " empty rows");
    if (st.removedCols) parts.push(st.removedCols + " empty columns");
    statRemovedDetail.textContent = parts.length ? parts.join(" · ") : "nothing to remove";

    renderPreview(data);

    resultBlock.classList.remove("hidden");
    resultBlock.scrollIntoView({ behavior: "smooth", block: "nearest" });
    U.toast(removed > 0 ? "Cleaned: removed " + removed + " items" : "File was already clean", removed > 0 ? "success" : "info");
  }

  function renderPreview(data) {
    previewBody.innerHTML = "";
    previewCount.textContent = "";
    if (!data.length) {
      previewCount.textContent = "no rows";
      return;
    }
    var rows = data.slice(0, 11);
    var colCount = Math.max.apply(null, rows.map(function (r) {
      return r.length;
    }));
    var html = "";
    rows.forEach(function (row, ri) {
      html += "<tr>";
      for (var c = 0; c < colCount; c++) {
        var cell = row[c];
        var text = cell === undefined || cell === null ? "" : String(cell);
        if (ri === 0) {
          html += "<th>" + escapeHtml(text || "&nbsp;") + "</th>";
        } else {
          html += text ? "<td>" + escapeHtml(text) + "</td>" : '<td class="muted">∅</td>';
        }
      }
      html += "</tr>";
    });
    previewBody.innerHTML = html;
    previewCount.textContent = "showing " + Math.min(rows.length, 10) + " of " + data.length + " rows";
  }

  function escapeHtml(s) {
    var d = document.createElement("div");
    d.textContent = s;
    return d.innerHTML;
  }

  /* ---------- download ---------- */

  downloadBtn.addEventListener("click", function () {
    if (!cleanedData) return;
    var delim = delimiterSelect.value;
    var csv = Papa.unparse(cleanedData, { delimiter: delim, newline: "\n" });
    var ext = delim === "\t" ? "tsv" : "csv";
    var blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    var base = currentFile.name.replace(/\.[^/.]+$/, "");
    U.saveBlob(blob, base + "-cleaned." + ext);
  });

  resetBtn.addEventListener("click", function () {
    clearFile();
    resultBlock.classList.add("hidden");
    fileInput.value = "";
    cleanedData = null;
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