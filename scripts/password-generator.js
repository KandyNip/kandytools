/* Password / UUID / Hash generator — Web Crypto API, fully client-side */
(function () {
  "use strict";
  var U = window.tools;
  if (!U) return;

  var $ = function (id) {
    return document.getElementById(id);
  };

  /* ---------- helpers ---------- */

  function randomInt(max) {
    // cryptographically secure, unbiased int in [0, max)
    var buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    var limit = 0x100000000 - (0x100000000 % max);
    var r = buf[0];
    if (r >= limit) return randomInt(max);
    return r % max;
  }

  function copyText(text, btn) {
    function success() {
      U.toast("Copied to clipboard", "success");
      if (btn) flashBtn(btn);
    }
    function fail() {
      U.toast("Copy failed — select the text manually", "error");
    }
    var done = false;
    function legacyCopy() {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-9999px";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try {
        ok = document.execCommand("copy");
      } catch (err) {
        /* ignore */
      }
      ta.remove();
      return ok;
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(
        function () {
          success();
        },
        function () {
          done = legacyCopy();
          done ? success() : fail();
        }
      );
    } else {
      done = legacyCopy();
      done ? success() : fail();
    }
  }

  function flashBtn(btn) {
    if (!btn) return;
    var orig = btn.innerHTML;
    btn.innerHTML = '<i data-lucide="check"></i>';
    btn.classList.add("copied");
    U.renderIcons();
    setTimeout(function () {
      btn.innerHTML = orig;
      btn.classList.remove("copied");
      U.renderIcons();
    }, 1600);
  }

  /* ---------- tabs ---------- */

  function setMode(mode) {
    var btns = document.querySelectorAll("#op-tabs .seg-btn");
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle("active", btns[i].getAttribute("data-mode") === mode);
    }
    var contents = document.querySelectorAll(".kg-content");
    for (var j = 0; j < contents.length; j++) {
      contents[j].classList.toggle("active", contents[j].getAttribute("data-op-content") === mode);
    }
    U.renderIcons();
  }

  /* ---------- password ---------- */

  var SETS = {
    upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
    lower: "abcdefghijklmnopqrstuvwxyz",
    nums: "0123456789",
    syms: "!@#$%^&*"
  };

  var lenRange = $("len-range"),
    lenValue = $("len-value"),
    pwOutput = $("pw-output"),
    pwBatch = $("pw-batch"),
    strengthLabel = $("strength-label"),
    strengthSegs = $("strength-segs");

  function selectedSets() {
    var keys = [];
    if ($("set-upper").checked) keys.push("upper");
    if ($("set-lower").checked) keys.push("lower");
    if ($("set-nums").checked) keys.push("nums");
    if ($("set-syms").checked) keys.push("syms");
    return keys;
  }

  function generatePassword(len, keys) {
    var pools = keys.map(function (k) {
      return SETS[k];
    });
    var pool = pools.join("");
    var chars = [];
    for (var i = 0; i < pools.length; i++) {
      chars.push(pools[i][randomInt(pools[i].length)]);
    }
    while (chars.length < len) {
      chars.push(pool[randomInt(pool.length)]);
    }
    // Fisher–Yates shuffle with crypto randomness
    for (var j = chars.length - 1; j > 0; j--) {
      var k = randomInt(j + 1);
      var tmp = chars[j];
      chars[j] = chars[k];
      chars[k] = tmp;
    }
    return chars.join("");
  }

  function strengthInfo(len, keys) {
    var poolSize = 0;
    keys.forEach(function (k) {
      poolSize += SETS[k].length;
    });
    var bits = len * (Math.log(poolSize) / Math.LN2);
    if (bits < 40) return { label: "Weak", score: 1 };
    if (bits < 60) return { label: "Fair", score: 2 };
    if (bits < 80) return { label: "Strong", score: 3 };
    return { label: "Very strong", score: 4 };
  }

  function renderPasswords() {
    var len = parseInt(lenRange.value, 10);
    var keys = selectedSets();
    if (keys.length === 0) {
      pwOutput.value = "";
      $("copy-pw").disabled = true;
      strengthLabel.textContent = "—";
      strengthSegs.className = "strength-segs";
      $("pw-batch") && ($("pw-batch").innerHTML = "");
      return;
    }
    $("copy-pw").disabled = false;

    var info = strengthInfo(len, keys);
    strengthLabel.textContent = info.label;
    strengthLabel.className = "strength-label st-" + info.score;
    strengthSegs.className = "strength-segs s" + info.score;

    var batch = $("batch-toggle").checked;
    var count = batch ? 5 : 1;

    if (!batch) {
      pwOutput.value = generatePassword(len, keys);
      pwBatch.classList.add("hidden");
    } else {
      pwOutput.value = generatePassword(len, keys);
      var rows = "";
      for (var i = 1; i < count; i++) {
        rows +=
          '<div class="kg-row">' +
          '<input type="text" class="mono-input" readonly spellcheck="false" value="' + esc(generatePassword(len, keys)) + '" />' +
          '<button class="copy-btn kg-copy" title="Copy"><i data-lucide="copy"></i></button>' +
          "</div>";
      }
      pwBatch.innerHTML = rows;
      pwBatch.classList.remove("hidden");
    }
    U.renderIcons();
  }

  function esc(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  /* ---------- uuid ---------- */

  function uuidV4Raw() {
    var b = new Uint8Array(16);
    crypto.getRandomValues(b);
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    var s = "";
    for (var i = 0; i < 16; i++) {
      s += (b[i] < 16 ? "0" : "") + b[i].toString(16);
      if (i === 3 || i === 5 || i === 7 || i === 9) s += "-";
    }
    return s;
  }

  var uuidFormat = "dashed";

  function formatUuid(raw) {
    if (uuidFormat === "plain") return raw.replace(/-/g, "");
    if (uuidFormat === "upper") return raw.toUpperCase();
    return raw;
  }

  function renderUuids() {
    var uuids = [];
    var count = $("uuid-batch").checked ? 10 : 1;
    for (var i = 0; i < count; i++) uuids.push(formatUuid(uuidV4Raw()));
    var out = $("uuid-output");
    var batchEl = $("uuid-batch-out");
    out.value = uuids[0];
    if (count === 1) {
      batchEl.classList.add("hidden");
      batchEl.innerHTML = "";
    } else {
      var rows = "";
      for (var j = 1; j < uuids.length; j++) {
        rows +=
          '<div class="kg-row">' +
          '<input type="text" class="mono-input" readonly spellcheck="false" value="' + esc(uuids[j]) + '" />' +
          '<button class="copy-btn kg-copy" title="Copy"><i data-lucide="copy"></i></button>' +
          "</div>";
      }
      batchEl.innerHTML = rows;
      batchEl.classList.remove("hidden");
    }
    U.renderIcons();
  }

  /* ---------- hash ---------- */

  function toHex(buf) {
    var bytes = new Uint8Array(buf);
    var s = "";
    for (var i = 0; i < bytes.length; i++) {
      s += (bytes[i] < 16 ? "0" : "") + bytes[i].toString(16);
    }
    return s;
  }

  function hashText(algo, text) {
    if (algo === "MD5") {
      return new Promise(function (resolve, reject) {
        if (typeof window.md5 === "function") resolve(window.md5(text));
        else reject(new Error("MD5 library not loaded"));
      });
    }
    if (!window.crypto || !window.crypto.subtle) {
      return Promise.reject(new Error("Web Crypto API unavailable (needs HTTPS)"));
    }
    return window.crypto.subtle.digest("SHA-256" === algo ? "SHA-256" : algo, new TextEncoder().encode(text)).then(toHex);
  }

  var hashTimer = null;

  function renderHash() {
    var text = $("hash-input").value;
    var algo = $("hash-algo").value;
    var out = $("hash-output");
    var meta = $("hash-meta");
    if (!text) {
      out.value = "";
      meta.textContent = "—";
      return;
    }
    hashText(algo, text)
      .then(function (hexStr) {
        out.value = hexStr;
        meta.textContent = algo + " · " + text.length + " chars in → " + hexStr.length + " hex chars";
      })
      .catch(function (err) {
        out.value = "";
        meta.textContent = "Error: " + err.message;
      });
  }

  /* ---------- events ---------- */

  var tabs = document.querySelectorAll("#op-tabs .seg-btn");
  for (var t = 0; t < tabs.length; t++) {
    tabs[t].addEventListener("click", function () {
      setMode(this.getAttribute("data-mode"));
    });
  }

  lenRange.addEventListener("input", function () {
    lenValue.textContent = lenRange.value;
    renderPasswords();
  });

  ["set-upper", "set-lower", "set-nums", "set-syms"].forEach(function (id) {
    $(id).addEventListener("change", renderPasswords);
  });

  $("batch-toggle").addEventListener("change", renderPasswords);
  $("gen-pw").addEventListener("click", renderPasswords);
  $("copy-pw").addEventListener("click", function () {
    if (pwOutput.value) copyText(pwOutput.value, this);
  });

  var uuidFormatBtns = document.querySelectorAll("#uuid-format-seg .seg-btn");
  for (var u = 0; u < uuidFormatBtns.length; u++) {
    uuidFormatBtns[u].addEventListener("click", function () {
      uuidFormat = this.getAttribute("data-format");
      for (var x = 0; x < uuidFormatBtns.length; x++) {
        uuidFormatBtns[x].classList.toggle("active", uuidFormatBtns[x] === this);
      }
      renderUuids();
    });
  }

  $("uuid-batch").addEventListener("change", renderUuids);
  $("gen-uuid").addEventListener("click", renderUuids);
  $("copy-uuid").addEventListener("click", function () {
    var v = $("uuid-output").value;
    if (v) copyText(v, this);
  });

  $("gen-hash").addEventListener("click", renderHash);
  $("hash-algo").addEventListener("change", renderHash);
  $("hash-input").addEventListener("input", function () {
    clearTimeout(hashTimer);
    hashTimer = setTimeout(renderHash, 300);
  });
  $("copy-hash").addEventListener("click", function () {
    var v = $("hash-output").value;
    if (v) copyText(v, this);
  });

  // batch rows: event delegation for copy buttons
  document.addEventListener("click", function (ev) {
    var btn = ev.target.closest ? ev.target.closest(".kg-copy") : null;
    if (!btn) return;
    var row = btn.parentNode;
    var input = row.querySelector(".mono-input");
    if (input && input.value) copyText(input.value, btn);
  });

  /* ---------- boot ---------- */

  renderPasswords();
  renderUuids();
  renderHash();

  // related tools
  var host = document.querySelector("[data-related]");
  if (host) {
    var key = host.getAttribute("data-related");
    var html = "";
    U.TOOLS.forEach(function (tt) {
      if (tt.key === key) return;
      html +=
        '<a class="related-item" href="' + tt.url + '">' +
        '<span class="ri-icon"><i data-lucide="' + tt.icon + '"></i></span>' +
        '<span><span class="ri-name" style="display:block">' + tt.name + '</span><span class="ri-desc">' + tt.desc + "</span></span>" +
        "</a>";
    });
    host.innerHTML = html;
    U.renderIcons();
  }
})();