/* ============================================================================
   GeoDev Offline Field Mode & Persistent Session Manager (V1.0)
   - يحفظ جلسة المستخدم واشتراك PRO محلياً حتى تفتح المنصة وأدوات المساحة بدون إنترنت
   - يتيح العمل الكامل أوفلاين على:
     (محطة إكسيل المساحة، تحويل الإحداثيات، COGO، حساب الكميات والحفر، المناسيب،
      المضلع Traverse، المنحنيات، حاسبة الأشكال والمثلثات، تحويل الوحدات، المختبر JS)
   - يعرض شريط حالة أوفلاين أنيق وينبّه بلطف فقط عند طلب ميزة تحتاج إنترنت (مثل الشات الذكي)
   ============================================================================ */
(function () {
  "use strict";
  if (window.GeoDevOfflineModeV1Init) return;
  window.GeoDevOfflineModeV1Init = true;

  const OFFLINE_SESSION_KEY = "gd_offline_saved_session_v1";

  // 1. حفظ واستعادة الجلسة تلقائياً للعمل في المواقع بدون إنترنت
  function backupActiveSession() {
    try {
      if (sessionStorage.getItem("gd_auth") === "1") {
        const snapshot = {
          auth: "1",
          role: sessionStorage.getItem("gd_role") || "user",
          name: sessionStorage.getItem("gd_name") || "مهندس مساح",
          email: sessionStorage.getItem("gd_email") || "",
          savedAt: Date.now()
        };
        localStorage.setItem(OFFLINE_SESSION_KEY, JSON.stringify(snapshot));
      }
    } catch (_) {}
  }

  function restoreOfflineSessionIfNeeded() {
    try {
      if (sessionStorage.getItem("gd_auth") === "1") return;
      const raw = localStorage.getItem(OFFLINE_SESSION_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved && saved.auth === "1") {
        // إذا كان الجهاز أوفلاين أو في وضع التطبيق، استعد الجلسة فوراً
        if (!navigator.onLine) {
          sessionStorage.setItem("gd_auth", "1");
          sessionStorage.setItem("gd_role", saved.role || "user");
          sessionStorage.setItem("gd_name", saved.name || "مهندس مساح");
          sessionStorage.setItem("gd_email", saved.email || "");
          document.documentElement.classList.add("gd-skip-gate");
          const gate = document.getElementById("gate");
          if (gate) gate.style.display = "none";
        }
      }
    } catch (_) {}
  }

  // مسح النسخة المحفوظة عند تسجيل الخروج الصريح فقط
  document.addEventListener(
    "click",
    e => {
      const btn = e.target.closest("button");
      if (btn && (btn.getAttribute("onclick") || "").includes("logout()")) {
        localStorage.removeItem(OFFLINE_SESSION_KEY);
      }
    },
    true
  );

  // 2. شريط تنبيه وضع العمل بدون إنترنت (يظهر فقط عند انقطاع الشبكة)
  function updateOfflineBanner() {
    let banner = document.getElementById("gdOfflineFieldBanner");

    if (navigator.onLine) {
      if (banner) banner.remove();
      backupActiveSession();
      return;
    }

    restoreOfflineSessionIfNeeded();

    if (!banner) {
      banner = document.createElement("div");
      banner.id = "gdOfflineFieldBanner";
      banner.style.cssText = `
        direction: rtl;
        text-align: center;
        background: linear-gradient(90deg, #1e293b, #0f172a);
        border-bottom: 1.5px solid #e09f24;
        color: #fbbf24;
        font-size: 11.5px;
        font-weight: 900;
        padding: 6px 12px;
        position: sticky;
        top: 0;
        z-index: 95;
      `;
      banner.innerHTML =
        "وضع العمل الميداني (بدون إنترنت) — قسم المساحة، محطة الإكسيل، والحاسبات الهندسية تعمل بالكامل أوفلاين";
      const header = document.querySelector("header");
      if (header && header.parentNode) {
        header.insertAdjacentElement("afterend", banner);
      } else if (document.body) {
        document.body.prepend(banner);
      }
    }
  }

  // 3. تنبيه ذكي عند محاولة استخدام ميزة سحابية (AI Chat) أثناء انقطاع الإنترنت
  function guardOnlineOnlyFeatures() {
    const origSend = window.send;
    if (typeof origSend === "function" && !origSend._gdOfflineWrapped) {
      window.send = function () {
        if (!navigator.onLine) {
          if (typeof window.toast === "function") {
            window.toast("المساعد الذكي يحتاج اتصالاً بالإنترنت — أدوات المساحة والإكسيل تعمل معك أوفلاين الآن", "warn");
          }
          return;
        }
        return origSend.apply(this, arguments);
      };
      window.send._gdOfflineWrapped = true;
    }

    const origGisSend = window.gisSend;
    if (typeof origGisSend === "function" && !origGisSend._gdOfflineWrapped) {
      window.gisSend = function () {
        if (!navigator.onLine) {
          if (typeof window.toast === "function") {
            window.toast("شات الجغرافيا يحتاج اتصالاً بالإنترنت — أدوات المساحة تعمل معك أوفلاين", "warn");
          }
          return;
        }
        return origGisSend.apply(this, arguments);
      };
      window.gisSend._gdOfflineWrapped = true;
    }
  }

  // 4. تجهيز وتخزين كافة الملفات أوفلاين في الخلفية عند أول فتح متصل بالإنترنت
  function warmUpOfflineCache() {
    if (!navigator.onLine || !("caches" in window)) return;
    setTimeout(() => {
      caches.open("geodev-offline-v5").then(cache => {
        const scripts = Array.from(document.querySelectorAll("script[src], link[rel='stylesheet'][href]"))
          .map(el => el.src || el.href)
          .filter(u => u && u.startsWith("http"));
        scripts.forEach(url => {
          cache.match(url).then(found => {
            if (!found) {
              fetch(url).then(res => { if (res.ok) cache.put(url, res); }).catch(() => {});
            }
          });
        });
      }).catch(() => {});
    }, 3000);
  }

  restoreOfflineSessionIfNeeded();

  function init() {
    backupActiveSession();
    updateOfflineBanner();
    guardOnlineOnlyFeatures();
    warmUpOfflineCache();

    setInterval(backupActiveSession, 5000);
    window.addEventListener("online", updateOfflineBanner);
    window.addEventListener("offline", updateOfflineBanner);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
