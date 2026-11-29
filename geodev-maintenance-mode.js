/* ============================================================================
   GeoDev Studio Pro — شاشة وضع الصيانة (تروس هندسية دوّارة + استثناء الأدمن)
   - تظهر شاشة الصيانة كاملة للزوار والمستخدمين مع تروس متحركة وتوقيع م. أحمد سمير
   - تسمح لحساب الأدمن (eng.ahmedsamir.gis@gmail.com) بتجاوز الشاشة ومعاينة الموقع
   - للإيقاف لاحقاً: غيّر MAINTENANCE_ACTIVE إلى false أو احذف السطر من index.html
   ============================================================================ */
(function () {
  "use strict";
  if (window.GeoDevMaintenanceModeInit) return;
  window.GeoDevMaintenanceModeInit = true;

  // للتحكم في التشغيل أو الإيقاف: true = وضع الصيانة مفعّل | false = الموقع مفتوح للجميع
  const MAINTENANCE_ACTIVE = false;
  const ADMIN_EMAIL = "eng.ahmedsamir.gis@gmail.com";

  if (!MAINTENANCE_ACTIVE) return;

  function isCurrentUserAdmin() {
    try {
      if (sessionStorage.getItem("gd_role") === "admin") return true;
      const savedEmail = String(sessionStorage.getItem("gd_email") || "").toLowerCase();
      if (savedEmail === ADMIN_EMAIL) return true;
      if (window.firebase && firebase.apps && firebase.apps.length && firebase.auth().currentUser) {
        const uEmail = String(firebase.auth().currentUser.email || "").toLowerCase();
        if (uEmail === ADMIN_EMAIL) return true;
      }
    } catch (_) {}
    return false;
  }

  function injectMaintenanceStyles() {
    if (document.getElementById("gdMaintenanceStyles")) return;
    const style = document.createElement("style");
    style.id = "gdMaintenanceStyles";
    style.textContent = `
      @keyframes gdGearSpinCW {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
      @keyframes gdGearSpinCCW {
        from { transform: rotate(360deg); }
        to { transform: rotate(0deg); }
      }
      @keyframes gdPulseGlow {
        0%, 100% { opacity: 0.65; transform: scale(0.98); }
        50% { opacity: 1; transform: scale(1.03); }
      }

      #gdMaintenanceOverlay {
        position: fixed;
        inset: 0;
        z-index: 2147483640;
        background: radial-gradient(circle at center, #211d19 0%, #141210 68%, #0b0a09 100%);
        color: #f5f5f4;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: space-between;
        padding: 28px 18px calc(22px + env(safe-area-inset-bottom, 0px));
        direction: rtl;
        text-align: center;
        font-family: 'Cairo', sans-serif;
        overflow: hidden;
      }

      /* شبكة هندسية خفيفة في الخلفية */
      #gdMaintenanceOverlay::before {
        content: "";
        position: absolute;
        inset: 0;
        background-image:
          linear-gradient(to right, rgba(224, 159, 36, 0.05) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(224, 159, 36, 0.05) 1px, transparent 1px);
        background-size: 36px 36px;
        pointer-events: none;
      }

      .gd-maint-top-brand {
        position: relative;
        z-index: 2;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 6px 16px;
        border-radius: 999px;
        background: rgba(224, 159, 36, 0.12);
        border: 1px solid rgba(224, 159, 36, 0.45);
        color: #fbbf24;
        font-size: 13px;
        font-weight: 900;
        letter-spacing: 0.4px;
      }

      .gd-maint-center {
        position: relative;
        z-index: 2;
        max-width: 480px;
        width: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
      }

      /* حاوية التروس المتداخلة */
      .gd-gears-stage {
        position: relative;
        width: 170px;
        height: 140px;
        margin-bottom: 18px;
      }
      .gd-gear-main {
        position: absolute;
        top: 10px;
        right: 22px;
        width: 92px;
        height: 92px;
        color: #e09f24;
        filter: drop-shadow(0 0 18px rgba(224, 159, 36, 0.35));
        animation: gdGearSpinCW 9s linear infinite;
      }
      .gd-gear-secondary {
        position: absolute;
        bottom: 8px;
        left: 24px;
        width: 64px;
        height: 64px;
        color: #38bdf8;
        filter: drop-shadow(0 0 14px rgba(56, 189, 248, 0.3));
        animation: gdGearSpinCCW 6.2s linear infinite;
      }

      .gd-maint-badge {
        display: inline-block;
        background: rgba(234, 179, 8, 0.16);
        border: 1.5px solid #e09f24;
        color: #fbbf24;
        padding: 4px 14px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 900;
        margin-bottom: 10px;
        animation: gdPulseGlow 2.4s ease-in-out infinite;
      }

      .gd-maint-title {
        margin: 0 0 10px;
        font-size: 26px;
        font-weight: 900;
        color: #ffffff;
        line-height: 1.35;
      }

      .gd-maint-desc {
        margin: 0 0 20px;
        font-size: 14px;
        color: #a8a29e;
        line-height: 1.8;
      }

      .gd-maint-progress {
        width: 100%;
        max-width: 300px;
        height: 6px;
        background: #292524;
        border-radius: 999px;
        overflow: hidden;
        border: 1px solid #3f3a36;
      }
      .gd-maint-progress-bar {
        width: 65%;
        height: 100%;
        background: linear-gradient(90deg, #b45309, #fbbf24, #38bdf8);
        border-radius: 999px;
        animation: gdPulseGlow 2s ease-in-out infinite;
      }

      .gd-maint-footer {
        position: relative;
        z-index: 2;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
      }
      .gd-maint-signature {
        font-size: 15px;
        font-weight: 900;
        color: #fbbf24;
        padding: 7px 20px;
        border-radius: 12px;
        background: rgba(30, 27, 24, 0.9);
        border: 1px solid #38332e;
      }
      .gd-maint-admin-bypass {
        background: transparent;
        border: 0;
        color: #57534e;
        font-size: 11px;
        cursor: pointer;
        font-family: inherit;
      }
      .gd-maint-admin-bypass:hover {
        color: #a8a29e;
      }
    `;
    document.head.appendChild(style);
  }

  function renderMaintenanceScreen() {
    if (isCurrentUserAdmin()) {
      const existing = document.getElementById("gdMaintenanceOverlay");
      if (existing) existing.remove();
      return;
    }

    if (document.getElementById("gdMaintenanceOverlay")) return;

    const gearSvg = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="3.2"/>
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
      </svg>
    `;

    const overlay = document.createElement("div");
    overlay.id = "gdMaintenanceOverlay";
    overlay.innerHTML = `
      <div class="gd-maint-top-brand">
        <span>GeoDev Studio Pro</span>
      </div>

      <div class="gd-maint-center">
        <div class="gd-gears-stage">
          <div class="gd-gear-main">${gearSvg}</div>
          <div class="gd-gear-secondary">${gearSvg}</div>
        </div>

        <span class="gd-maint-badge">تحديث وتطوير المنصة</span>
        <h1 class="gd-maint-title">الموقع جاري الصيانة الآن</h1>
        <p class="gd-maint-desc">
          نعمل حالياً على إضافة أدوات مساحة وذكاء اصطناعي جديدة وتحسين سرعة الأداء. سنعود للعمل خلال لحظات.
        </p>

        <div class="gd-maint-progress">
          <div class="gd-maint-progress-bar"></div>
        </div>
      </div>

      <div class="gd-maint-footer">
        <div class="gd-maint-signature">تطوير وإشراف: م. أحمد سمير</div>
        <button type="button" id="gdMaintAdminBypassBtn" class="gd-maint-admin-bypass">
          دخول الإدارة
        </button>
      </div>
    `;

    document.body.appendChild(overlay);

    // زر دخول الإدارة لك أنت فقط لتسجيل الدخول وتجاوز شاشة الصيانة
    document.getElementById("gdMaintAdminBypassBtn").onclick = () => {
      overlay.style.display = "none";
      const gate = document.getElementById("gate");
      if (gate) gate.style.display = "flex";
    };
  }

  function init() {
    injectMaintenanceStyles();
    renderMaintenanceScreen();

    // مراقبة تسجيل دخول الأدمن لإزالة شاشة الصيانة تلقائياً فور دخوله
    const checkFb = setInterval(() => {
      if (window.firebase && firebase.apps && firebase.apps.length) {
        clearInterval(checkFb);
        firebase.auth().onAuthStateChanged(() => {
          renderMaintenanceScreen();
        });
      }
    }, 400);
    setTimeout(() => clearInterval(checkFb), 10000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
