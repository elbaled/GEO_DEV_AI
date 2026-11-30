/* ============================================================================
   GeoDev Universal Mobile & Android APK File Bridge (V4.0 - Zero External Links)
   - يمنع حذف روابط الملفات المؤقتة مبكراً (تأخير revokeObjectURL 60 ثانية)
   - يتيح تعديل اسم الملف (مثل Area_1) مع تثبيت الصيغة (.xlsx / .csv / .dxf / .sdr / .kml)
   - يفتح نافذة الحفظ والمشاركة الأصلية في أندرويد بصيغ MIME متوافقة 100% (بدون مواقع خارجية)
   - يعالج مشكلة عدم استجابة زر اختيار الملفات (<input type="file">) في تطبيقات WebView
   - زر تحديث فوري (⟳ تحديث) لكسر الكاش في الهيدر العلوي
   ============================================================================ */
(function () {
  "use strict";
  if (window.GeoDevAndroidBridgeV4Init) return;
  window.GeoDevAndroidBridgeV4Init = true;

  function isMobileOrWebView() {
    const ua = (navigator.userAgent || "").toLowerCase();
    return (
      /android|iphone|ipad|ipod|mobile|wv|median|gonative|appcreator/i.test(ua) ||
      window.matchMedia("(display-mode: standalone)").matches ||
      window.innerWidth <= 900
    );
  }

  // 1. مخزن الملفات + منع الحذف الفوري لروابط blob: حتى يكتمل التنزيل على الهاتف
  const blobRegistry = new Map();
  const origCreateObjectURL = URL.createObjectURL.bind(URL);
  const origRevokeObjectURL = URL.revokeObjectURL.bind(URL);

  URL.createObjectURL = function (obj) {
    const url = origCreateObjectURL(obj);
    if (obj instanceof Blob) {
      blobRegistry.set(url, obj);
      if (blobRegistry.size > 30) {
        const oldest = blobRegistry.keys().next().value;
        blobRegistry.delete(oldest);
      }
    }
    return url;
  };

  URL.revokeObjectURL = function (url) {
    setTimeout(() => {
      try { origRevokeObjectURL(url); } catch (_) {}
    }, 60000);
  };

  // صيغ MIME قياسية يقبلها نظام أندرويد (Share Sheet & Files) دون رفض
  function getAndroidSafeMime(ext) {
    const e = String(ext || "").toLowerCase();
    if (e === "xlsx") return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    if (e === "xls") return "application/vnd.ms-excel";
    if (e === "pdf") return "application/pdf";
    if (e === "zip") return "application/zip";
    if (e === "json" || e === "geojson") return "application/json";
    if (e === "html") return "text/html";
    // الصيغ المساحية النصية (csv, txt, dxf, sdr, str, gsi, dat, kml, scr) تُمرر كـ text/plain ليقبلها أندرويد فوراً
    return "text/plain";
  }

  function splitFilename(rawFilename) {
    const clean = String(rawFilename || `GeoDev_${Date.now()}.txt`).trim();
    const lastDot = clean.lastIndexOf(".");
    if (lastDot <= 0) return { baseName: clean, ext: "txt" };
    return {
      baseName: clean.slice(0, lastDot),
      ext: clean.slice(lastDot + 1).toLowerCase()
    };
  }

  function sanitizeBaseName(name, fallback) {
    const cleaned = String(name || "")
      .trim()
      .replace(/[\\/:*?"<>|]+/g, "_")
      .replace(/\s+/g, "_");
    return cleaned || fallback;
  }

  function isBinaryExt(ext) {
    return ["xlsx", "xls", "pdf", "zip"].includes(String(ext || "").toLowerCase());
  }

  // 2. التنفيذ الفعلي للحفظ على ذاكرة الهاتف أو مشاركة الملف في أندرويد
  async function executePhoneSave(rawBlob, finalName, ext, statusBox) {
    const safeMime = getAndroidSafeMime(ext);
    const typedBlob = new Blob([rawBlob], { type: safeMime });
    const fileObj = new File([typedBlob], finalName, { type: safeMime, lastModified: Date.now() });

    const setStatus = (msg, ok = true) => {
      if (!statusBox) return;
      statusBox.style.display = "block";
      statusBox.style.borderColor = ok ? "#22c55e" : "#f59e0b";
      statusBox.style.color = ok ? "#4ade80" : "#fbbf24";
      statusBox.innerHTML = msg;
    };

    // المسار 1: جسر تطبيق أندرويد المدمج (إذا كان مفعّلاً في APK)
    try {
      const nativeBridge = window.Android || window.AndroidInterface || window.AppInventor;
      if (nativeBridge && typeof nativeBridge.saveFile === "function") {
        const reader = new FileReader();
        reader.onloadend = () => {
          nativeBridge.saveFile(reader.result, finalName, safeMime);
        };
        reader.readAsDataURL(typedBlob);
        setStatus(`تم إرسال <b>${finalName}</b> إلى مجلد التنزيلات في الهاتف.`);
        return;
      }
    } catch (_) {}

    // المسار 2: قائمة الحفظ والمشاركة الأصلية في أندرويد (Save to Files / Downloads / Drive / WhatsApp)
    try {
      if (navigator.share) {
        const canShareFiles = !navigator.canShare || navigator.canShare({ files: [fileObj] });
        if (canShareFiles) {
          await navigator.share({
            files: [fileObj],
            title: finalName
          });
          setStatus(`تم تجهيز <b>${finalName}</b> — اختر «حفظ في الملفات / مدير الملفات» أو التطبيق المطلوب.`);
          return;
        }
      }
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }

    // المسار 3: التنزيل المباشر عبر المتصفح (برابط blob مستمر لمدة دقيقة)
    try {
      const blobUrl = origCreateObjectURL(typedBlob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = finalName;
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => {
        try { origRevokeObjectURL(blobUrl); } catch (_) {}
      }, 60000);
      setStatus(`بدأ حفظ الملف <b>${finalName}</b> في مجلد التنزيلات (Downloads) على هاتفك.`);
    } catch (_) {
      setStatus(`استخدم زر «عرض ونسخ محتوى الملف» بالأسفل لحفظ البيانات فوراً.`, false);
    }
  }

  // 3. نافذة تسمية الملف وحفظه في الهاتف
  function openPhoneSaveDialog(blob, rawFilename) {
    const { baseName, ext } = splitFilename(rawFilename);
    const binary = isBinaryExt(ext);

    const old = document.getElementById("gdAndroidExportModal");
    if (old) old.remove();

    const modal = document.createElement("div");
    modal.id = "gdAndroidExportModal";
    modal.style.cssText = `
      position: fixed; inset: 0; z-index: 999999;
      background: rgba(10, 9, 8, 0.90); backdrop-filter: blur(7px);
      display: flex; align-items: center; justify-content: center;
      padding: 16px; direction: rtl; font-family: inherit;
    `;

    modal.innerHTML = `
      <div style="width:100%;max-width:440px;background:#1e1b18;border:2px solid #e09f24;border-radius:18px;padding:18px;color:#f5f5f4;text-align:right;box-shadow:0 24px 60px rgba(0,0,0,0.85);max-height:92vh;overflow-y:auto;">
        <div style="text-align:center;margin-bottom:10px;">
          <span style="display:inline-block;background:rgba(34,197,94,0.16);border:1px solid #22c55e;color:#4ade80;font-size:11.5px;font-weight:900;padding:3px 12px;border-radius:999px;">
            حفظ الملف على الهاتف
          </span>
        </div>

        <label style="display:block;font-size:12.5px;font-weight:900;color:#fbbf24;margin-bottom:6px;">
          اسم الملف (اكتب الاسم والصيغة ثابتة تلقائياً):
        </label>

        <div style="display:flex;align-items:stretch;direction:ltr;border:1.5px solid #e09f24;border-radius:11px;overflow:hidden;background:#141210;margin-bottom:12px;">
          <input type="text" id="gdCustomFileBaseInput" value="${baseName}"
            placeholder="Area_1"
            style="flex:1;min-width:0;border:0;background:transparent;color:#ffffff;padding:11px 12px;font-size:14px;font-weight:800;font-family:monospace;outline:none;margin:0;">
          <span style="display:flex;align-items:center;padding:0 13px;background:#292524;color:#fbbf24;font-weight:900;font-size:14px;font-family:monospace;border-left:1px solid #44403c;user-select:none;">
            .${ext}
          </span>
        </div>

        <div id="gdAndroidDownloadStatus" style="display:none;margin-bottom:10px;padding:9px 10px;border-radius:9px;background:rgba(34,197,94,0.14);border:1px solid #22c55e;color:#4ade80;font-size:12px;font-weight:800;text-align:center;"></div>

        <div style="display:flex;flex-direction:column;gap:9px;">
          <button type="button" id="gdDirectSaveToPhoneBtn"
            style="width:100%;padding:13px;border-radius:11px;border:0;background:linear-gradient(135deg,#22c55e,#15803d);color:#ffffff;font-size:14.5px;font-weight:900;cursor:pointer;font-family:inherit;">
            حفظ في الهاتف / مشاركة الملف
          </button>

          ${!binary ? `
            <button type="button" id="gdToggleRawTextPreviewBtn"
              style="width:100%;padding:10px;border-radius:10px;border:1px solid #38bdf8;background:#0f172a;color:#38bdf8;font-size:12.5px;font-weight:800;cursor:pointer;font-family:inherit;">
              عرض ونسخ محتوى الملف كنص
            </button>
            <div id="gdRawFilePreviewBox" style="display:none;margin-top:4px;">
              <textarea id="gdRawFileTextarea" readonly rows="6"
                style="width:100%;box-sizing:border-box;background:#090d16;color:#4ade80;border:1px solid #334155;border-radius:9px;padding:8px;font-family:monospace;font-size:11.5px;direction:ltr;"></textarea>
              <button type="button" id="gdCopyRawTextareaBtn"
                style="width:100%;margin-top:5px;padding:9px;border-radius:9px;border:0;background:#e09f24;color:#141210;font-weight:900;font-size:12.5px;cursor:pointer;font-family:inherit;">
                نسخ الكل إلى الحافظة
              </button>
            </div>
          ` : ""}

          <button type="button" id="gdCloseAndroidExportBtn"
            style="width:100%;padding:9px;border-radius:10px;border:1px solid #44403c;background:#292524;color:#a8a29e;font-size:12px;font-weight:800;cursor:pointer;font-family:inherit;">
            إغلاق
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const nameInput = document.getElementById("gdCustomFileBaseInput");
    const statusBox = document.getElementById("gdAndroidDownloadStatus");

    const getFinalFilename = () => {
      const safeBase = sanitizeBaseName(nameInput.value, baseName);
      return `${safeBase}.${ext}`;
    };

    document.getElementById("gdDirectSaveToPhoneBtn").onclick = async function () {
      const finalName = getFinalFilename();
      this.disabled = true;
      this.textContent = "جاري الحفظ...";
      await executePhoneSave(blob, finalName, ext, statusBox);
      this.disabled = false;
      this.textContent = "حفظ في الهاتف / مشاركة الملف";
    };

    const togglePreviewBtn = document.getElementById("gdToggleRawTextPreviewBtn");
    if (togglePreviewBtn) {
      togglePreviewBtn.onclick = async () => {
        const box = document.getElementById("gdRawFilePreviewBox");
        const ta = document.getElementById("gdRawFileTextarea");
        if (box.style.display === "none") {
          box.style.display = "block";
          ta.value = await blob.text();
        } else {
          box.style.display = "none";
        }
      };

      document.getElementById("gdCopyRawTextareaBtn").onclick = async () => {
        const txt = await blob.text();
        try {
          await navigator.clipboard.writeText(txt);
        } catch (_) {
          const ta = document.getElementById("gdRawFileTextarea");
          ta.select();
          document.execCommand("copy");
        }
        if (typeof toast === "function") toast("تم نسخ محتوى الملف بالكامل إلى الحافظة", "success");
      };
    }

    document.getElementById("gdCloseAndroidExportBtn").onclick = () => modal.remove();
  }

  // 4. اعتراض جميع نقرات تحميل الملفات (blob:) على الهاتف والتطبيق
  document.addEventListener(
    "click",
    e => {
      const link = e.target.closest("a[download], a[href^='blob:']");
      if (!link) return;
      const href = link.getAttribute("href") || "";
      if (!href.startsWith("blob:")) return;

      if (isMobileOrWebView()) {
        e.preventDefault();
        e.stopPropagation();
        const blob = blobRegistry.get(href);
        const filename = link.getAttribute("download") || `GeoDev_${Date.now()}.txt`;
        if (blob) {
          openPhoneSaveDialog(blob, filename);
        } else {
          fetch(href)
            .then(r => r.blob())
            .then(b => openPhoneSaveDialog(b, filename))
            .catch(() => {});
        }
      }
    },
    true
  );

  // 5. اعتراض تصدير ملفات Excel (XLSX.writeFile) على الهاتف والتطبيق
  function patchSheetJSForMobile() {
    if (!isMobileOrWebView()) return;
    const iv = setInterval(() => {
      if (window.XLSX && window.XLSX.writeFile && !window.XLSX._gdMobilePatched) {
        window.XLSX._gdMobilePatched = true;
        const origWriteFile = window.XLSX.writeFile.bind(window.XLSX);
        window.XLSX.writeFile = function (wb, filename, opts) {
          try {
            const wbout = window.XLSX.write(wb, { bookType: "xlsx", type: "array", ...(opts || {}) });
            const blob = new Blob([wbout], {
              type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            });
            openPhoneSaveDialog(blob, filename || `GeoDev_${Date.now()}.xlsx`);
          } catch (_) {
            origWriteFile(wb, filename, opts);
          }
        };
        clearInterval(iv);
      }
    }, 600);
    setTimeout(() => clearInterval(iv), 25000);
  }

  // 6. إصلاح حقول رفع الملفات (<input type="file">) في WebView حتى لا تتجاهل اللمس
  function fixWebViewFileInputs() {
    document.querySelectorAll('input[type="file"]').forEach(inp => {
      if (inp.style.display === "none" || inp.hidden) {
        inp.hidden = false;
        inp.style.display = "block";
        inp.style.position = "fixed";
        inp.style.top = "-100px";
        inp.style.left = "-100px";
        inp.style.width = "1px";
        inp.style.height = "1px";
        inp.style.opacity = "0.01";
      }
    });
  }

  // 7. زر تحديث سريع (Refresh + مسح الكاش) في الهيدر العلوي
  function injectAppRefreshButton() {
    const header = document.querySelector("header");
    if (!header || document.getElementById("gdAppForceRefreshBtn")) return;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "gdAppForceRefreshBtn";
    btn.title = "تحديث التطبيق وجلب آخر التعديلات";
    btn.style.cssText = `
      background: #292524;
      color: #fbbf24;
      border: 1px solid #e09f24;
      border-radius: 9px;
      padding: 6px 10px;
      font-size: 12px;
      font-weight: 900;
      cursor: pointer;
      font-family: inherit;
      white-space: nowrap;
    `;
    btn.textContent = "⟳ تحديث";

    btn.onclick = async () => {
      btn.textContent = "⏳...";
      try {
        if ("serviceWorker" in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          for (const reg of regs) await reg.unregister();
        }
        if ("caches" in window) {
          const keys = await caches.keys();
          for (const k of keys) await caches.delete(k);
        }
      } catch (_) {}
      const cleanUrl = window.location.origin + window.location.pathname + "?refresh=" + Date.now();
      window.location.replace(cleanUrl);
    };

    header.appendChild(btn);
  }

  function init() {
    injectAppRefreshButton();
    patchSheetJSForMobile();
    fixWebViewFileInputs();
    setTimeout(fixWebViewFileInputs, 1500);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
