/* ============================================================================
   GeoDev Direct Native Download Restoration & Header Refresh Button (V5.0)
   - تم إلغاء نافذة الحفظ الوسيطة بالكامل وإرجاع طريقة التنزيل المباشرة الأصلية
   - تأخير حذف روابط blob: لمدة 60 ثانية لضمان اكتمال التنزيل على الهاتف والكمبيوتر
   - الإبقاء على زر (⟳ تحديث) في الشريط العلوي
   ============================================================================ */
(function () {
  "use strict";
  if (window.GeoDevNativeDownloadV5Init) return;
  window.GeoDevNativeDownloadV5Init = true;

  // تأخير إلغاء روابط الملفات المؤقتة لضمان اكتمال حفظ الملف قبل مسحه من الذاكرة
  const origRevokeObjectURL = URL.revokeObjectURL.bind(URL);
  URL.revokeObjectURL = function (url) {
    setTimeout(() => {
      try { origRevokeObjectURL(url); } catch (_) {}
    }, 60000);
  };

  // زر تحديث سريع (Refresh + مسح الكاش) في الهيدر العلوي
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

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", injectAppRefreshButton);
  } else {
    injectAppRefreshButton();
  }
})();
