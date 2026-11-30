/* ============================================================================
   لوحة الإدارة ومخزن الحسابات + صلاحية منسق الكورسات + إشعارات PRO (نسخة مستقرة سريعة الاستجابة)
   ============================================================================ */
(function () {
  "use strict";
  if (window.GEOAdminDashboardSegV7Init) return;
  window.GEOAdminDashboardSegV7Init = true;

  const ADMIN_EMAIL = "eng.ahmedsamir.gis@gmail.com";

  // حارس حماية: إغلاق نافذة انتهاء التجربة تلقائياً عن الأدمن والمشتركين النشطين
  setInterval(() => {
    const modal = Array.from(document.querySelectorAll("div")).find(
      el =>
        el.textContent &&
        el.textContent.includes("انتهت الفترة التجريبية (3 أيام)") &&
        getComputedStyle(el).position === "fixed"
    );
    if (!modal) return;

    const user = window.firebase && firebase.auth ? firebase.auth().currentUser : null;
    const email = String(user?.email || "").toLowerCase();
    const pageText = document.body.innerText || "";
    const hasActiveTimerOrPro = /(\d+)\s*d\s+\d+\s*h/i.test(pageText) || pageText.includes("ADMIN");

    if (email === ADMIN_EMAIL || hasActiveTimerOrPro) {
      modal.style.display = "none";
      modal.remove();
    }
  }, 600);

  const DAY_MS = 24 * 60 * 60 * 1000;

  let isSuperAdmin = false;
  let isCourseManager = false;
  let firestoreUsersMap = new Map();
  let workerUsersMap = new Map();
  let mergedUsersList = [];
  let courseCodesList = [];
  let courseManagersList = [];
  let dailyActivityStats = [];
  let currentCategoryFilter = "all_warehouse";
  let searchQuery = "";
  let visibleLimit = 30;
  let lastGeneratedCourseCode = "";
  let renderDebounceTimer = null;
  let lastTouchInteractionAt = 0;

  function notifyUser(msg, type = "info") {
    if (typeof window.toast === "function") {
      window.toast(msg, type);
    } else {
      alert(msg);
    }
  }

  function escapeHTML(val) {
    return String(val ?? "").replace(/[&<>"']/g, ch => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[ch]);
  }

  function injectStyles() {
    if (document.getElementById("gdAdminSegmentationStyles")) return;
    const style = document.createElement("style");
    style.id = "gdAdminSegmentationStyles";
    style.textContent = `
      #gdLoginLogoutChartCard,
      #gdAdminDashboardSection,
      #gdCourseCodeGenCard {
        direction: rtl;
        text-align: right;
        padding: 16px;
        font-family: inherit;
        background: #f8fafc;
        border-radius: 16px;
        margin: 14px 0;
        border: 2px solid #e09f24;
        color: #0f172a;
        position: relative;
        z-index: 5;
        pointer-events: auto !important;
      }
      #gdAdminDashboardSection button,
      #gdAdminDashboardSection input,
      #gdAdminDashboardSection select,
      #gdCourseCodeGenCard button,
      #gdCourseCodeGenCard input,
      #gdCourseCodeGenCard select {
        pointer-events: auto !important;
        touch-action: manipulation;
      }
      .gd-admin-top-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 10px;
        margin-bottom: 12px;
      }
      .gd-admin-title {
        margin: 0;
        font-size: 17px;
        font-weight: 900;
        color: #0f172a;
      }
      .gd-bulk-fix-btn {
        background: #dc2626;
        color: #ffffff;
        border: none;
        border-radius: 10px;
        padding: 8px 13px;
        font-size: 12px;
        font-weight: 900;
        cursor: pointer;
        font-family: inherit;
      }

      .gd-chart-bars {
        display: grid;
        grid-template-columns: repeat(7, 1fr);
        align-items: end;
        gap: 8px;
        height: 145px;
        padding: 14px 8px 6px;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 14px;
        margin-top: 10px;
      }
      .gd-chart-col {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-end;
        height: 100%;
        gap: 4px;
      }
      .gd-chart-pair {
        display: flex;
        align-items: flex-end;
        gap: 3px;
        height: 95px;
        width: 100%;
        justify-content: center;
      }
      .gd-bar-login {
        width: 11px;
        background: #16a34a;
        border-radius: 5px 5px 0 0;
        min-height: 4px;
        transition: height .3s ease;
      }
      .gd-bar-logout {
        width: 11px;
        background: #dc2626;
        border-radius: 5px 5px 0 0;
        min-height: 4px;
        transition: height .3s ease;
      }
      .gd-chart-num { font-size: 10px; font-weight: 900; color: #334155; }
      .gd-chart-day { font-size: 10px; font-weight: 800; color: #64748b; }
      .gd-chart-legend {
        display: flex;
        gap: 14px;
        font-size: 11.5px;
        font-weight: 800;
        margin-top: 8px;
      }

      .gd-segment-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(145px, 1fr));
        gap: 9px;
        margin-bottom: 14px;
      }
      .gd-segment-card {
        background: #ffffff;
        border: 2px solid #e2e8f0;
        border-radius: 14px;
        padding: 11px;
        cursor: pointer;
        transition: all 0.2s ease;
        user-select: none;
      }
      .gd-segment-card:hover, .gd-segment-card.active {
        border-color: #e09f24;
        background: #fffbeb;
      }
      .gd-segment-count { font-size: 22px; font-weight: 900; color: #b45309; }
      .gd-segment-label { font-size: 12.5px; font-weight: 800; color: #334155; }
      .gd-segment-sub { font-size: 10.5px; color: #64748b; }

      .gd-warehouse-search {
        width: 100%;
        box-sizing: border-box;
        padding: 10px 13px;
        border-radius: 12px;
        border: 1.5px solid #cbd5e1;
        background: #ffffff;
        color: #0f172a;
        font-size: 13px;
        font-family: inherit;
        margin-bottom: 12px;
      }

      .gd-users-section-header {
        margin-bottom: 12px;
        padding-bottom: 8px;
        border-bottom: 2px solid #e09f24;
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
      }
      .gd-users-section-title { font-size: 14.5px; font-weight: 900; color: #0f172a; }
      .gd-user-cards-list {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
        gap: 11px;
        max-height: 580px;
        overflow-y: auto;
      }
      .gd-admin-user-card {
        background: #ffffff;
        border: 1.5px solid #e2e8f0;
        border-radius: 12px;
        padding: 12px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 8px;
      }
      .gd-auc-header { display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap; }
      .gd-auc-name { font-weight: 900; font-size: 13.5px; color: #0f172a; }
      .gd-auc-email { font-size: 11.5px; color: #64748b; user-select: all; word-break: break-all; }
      .gd-badge { font-size: 10.5px; font-weight: 800; padding: 2px 8px; border-radius: 99px; }
      .gd-badge.active-pro { background: #dcfce7; color: #166534; }
      .gd-badge.active-plus { background: #fef3c7; color: #92400e; }
      .gd-badge.courses-ok { background: #ede9fe; color: #5b21b6; border: 1px solid #c4b5fd; }
      .gd-badge.trial-active { background: #e0f2fe; color: #075985; }
      .gd-badge.trial-expired { background: #fee2e2; color: #991b1b; }
      .gd-auc-dates {
        font-size: 11px;
        color: #475569;
        line-height: 1.5;
        background: #f8fafc;
        padding: 6px 8px;
        border-radius: 8px;
      }
      .gd-auc-actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
      .gd-admin-btn {
        flex: 1;
        min-width: 76px;
        padding: 8px 6px;
        font-size: 11.5px;
        font-weight: 900;
        border-radius: 8px;
        cursor: pointer;
        border: none;
        font-family: inherit;
      }
      .gd-admin-btn:active { transform: scale(0.97); }
      .gd-admin-btn.upgrade-pro { background: #0284c7; color: #fff; }
      .gd-admin-btn.courses-btn { background: #7c3aed; color: #fff; }
      .gd-admin-btn.demote { background: #dc2626; color: #fff; }
      .gd-admin-btn.notify-pro-btn {
        flex-basis: 100%;
        background: linear-gradient(135deg, #e09f24, #b45309);
        color: #141210;
      }

      .gd-cc-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
        gap: 10px;
        margin: 10px 0;
      }
      .gd-cc-input {
        width: 100%;
        box-sizing: border-box;
        padding: 10px 12px;
        border-radius: 10px;
        border: 1.5px solid #cbd5e1;
        background: #ffffff;
        color: #0f172a;
        font-size: 13px;
        font-weight: 700;
        font-family: inherit;
      }
      .gd-cc-result-box {
        background: #0f172a;
        color: #fbbf24;
        border: 2px dashed #e09f24;
        border-radius: 12px;
        padding: 12px;
        margin-top: 10px;
        text-align: center;
      }
      .gd-cc-code-text {
        font-size: 20px;
        font-weight: 900;
        letter-spacing: 1.5px;
        direction: ltr;
        display: inline-block;
        margin: 4px 0 8px;
        user-select: all;
      }
      .gd-cc-list {
        margin-top: 12px;
        max-height: 220px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 7px;
      }
      .gd-cc-item {
        background: #ffffff;
        border: 1px solid #cbd5e1;
        border-radius: 10px;
        padding: 8px 11px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 6px;
        font-size: 12px;
      }

      body.gd-course-mgr-restricted #adminPanel .gd-hide-for-course-mgr {
        display: none !important;
      }

      body.dark-mode #gdLoginLogoutChartCard,
      body.dark-mode #gdAdminDashboardSection,
      body.dark-mode #gdCourseCodeGenCard,
      [data-theme="dark"] #gdLoginLogoutChartCard,
      [data-theme="dark"] #gdAdminDashboardSection,
      [data-theme="dark"] #gdCourseCodeGenCard {
        background: #171c26;
        border-color: #2a3242;
        color: #ffffff;
      }
      body.dark-mode .gd-admin-title,
      body.dark-mode .gd-auc-name,
      body.dark-mode .gd-users-section-title,
      [data-theme="dark"] .gd-admin-title,
      [data-theme="dark"] .gd-auc-name,
      [data-theme="dark"] .gd-users-section-title {
        color: #ffffff;
      }
      body.dark-mode .gd-segment-card,
      body.dark-mode .gd-admin-user-card,
      body.dark-mode .gd-cc-item,
      body.dark-mode .gd-cc-input,
      body.dark-mode .gd-chart-bars,
      body.dark-mode .gd-warehouse-search,
      [data-theme="dark"] .gd-segment-card,
      [data-theme="dark"] .gd-admin-user-card,
      [data-theme="dark"] .gd-cc-item,
      [data-theme="dark"] .gd-cc-input,
      [data-theme="dark"] .gd-chart-bars,
      [data-theme="dark"] .gd-warehouse-search {
        background: #10141c;
        border-color: #2a3242;
        color: #ffffff;
      }
    `;
    document.head.appendChild(style);
  }

  function getFirestoreDb() {
    try {
      if (window.firebase && typeof firebase.firestore === "function") {
        return firebase.firestore();
      }
    } catch (_) {}
    return null;
  }

  function parseTimestampMs(raw) {
    if (!raw) return 0;
    if (typeof raw.toMillis === "function") return raw.toMillis();
    if (typeof raw === "number") return raw < 1e12 ? raw * 1000 : raw;
    if (typeof raw === "string") return new Date(raw).getTime() || 0;
    return 0;
  }

  function applyCourseManagerAdminViewRestrictions() {
    if (!isCourseManager || isSuperAdmin) return;
    document.body.classList.add("gd-course-mgr-restricted");

    const adminNavBtn = document.querySelector('[data-t="admin"]');
    if (adminNavBtn) {
      adminNavBtn.style.display = "";
      adminNavBtn.hidden = false;
    }

    const adminPanel = document.getElementById("adminPanel") || document.getElementById("admin");
    if (adminPanel) {
      adminPanel.style.display = "";
      adminPanel.classList.remove("hidden");
      const cards = Array.from(adminPanel.querySelectorAll(".card, div"));
      cards.forEach(card => {
        const txt = card.textContent || "";
        if (
          (txt.includes("إنشاء كود") && !txt.includes("الكورسات")) ||
          txt.includes("لوحة الإعدادات") ||
          txt.includes("استيراد وتنسيق كورسات")
        ) {
          card.classList.add("gd-hide-for-course-mgr");
        }
      });
    }
  }

  // تأخير إعادة الرسم حتى لا تتجمد الأزرار أثناء التفاعل مع اللوحة
  function scheduleDashboardRender(immediate = false) {
    if (immediate) {
      clearTimeout(renderDebounceTimer);
      renderAdminDashboard();
      return;
    }

    // إذا كان المستخدم يبحث أو يلمس اللوحة حالياً، نؤجل التحديث التلقائي 3 ثوانٍ
    const searchEl = document.getElementById("gdWarehouseSearchInput");
    const isTyping = searchEl && document.activeElement === searchEl;
    const isRecentlyTouched = Date.now() - lastTouchInteractionAt < 3000;

    if (isTyping || isRecentlyTouched) {
      clearTimeout(renderDebounceTimer);
      renderDebounceTimer = setTimeout(() => scheduleDashboardRender(false), 3200);
      return;
    }

    clearTimeout(renderDebounceTimer);
    renderDebounceTimer = setTimeout(() => {
      renderAdminDashboard();
    }, 900);
  }

  function rebuildMergedUsers(immediate = false) {
    const byKey = new Map();

    workerUsersMap.forEach((wu, key) => {
      byKey.set(key, Object.assign({}, wu));
    });

    firestoreUsersMap.forEach((fu, key) => {
      const existing = byKey.get(key) || {};
      byKey.set(key, Object.assign({}, existing, fu));
    });

    mergedUsersList = Array.from(byKey.values()).sort((a, b) => {
      const ta = parseTimestampMs(b.updatedAt || b.createdAt);
      const tb = parseTimestampMs(a.updatedAt || a.createdAt);
      return ta - tb;
    });

    scheduleDashboardRender(immediate);
  }

  function categorizeUser(u) {
    const now = Date.now();
    const plan = String(u.plan || u.tier || u.subscription || "").toLowerCase();
    const isProFlag = u.isPro === true || u.pro === true;

    const proUntil = parseTimestampMs(u.pro_until || u.proUntil || u.pro_end || u.expiresAt || u.expiry);
    const trialEnd = parseTimestampMs(u.trial_end || u.trialEnd);

    const hasPaidSub =
      ((isProFlag || plan.includes("pro") || plan.includes("plus")) && (!proUntil || proUntil > now)) ||
      (proUntil - now > 4 * DAY_MS);

    const isTrialLive = !hasPaidSub && trialEnd > now;

    if (hasPaidSub) {
      if (plan.includes("plus") || plan === "pro_plus") return "pro_plus";
      return "pro";
    }
    if (isTrialLive) return "trial_active";
    if (trialEnd > 0 && !isTrialLive) return "trial_expired";
    return "no_sub";
  }

  function generateRandomCourseCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const part = len => Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
    return `CRS-${part(4)}-${part(4)}`;
  }

  function renderCourseCodeGeneratorHTML() {
    if (!isSuperAdmin) return "";

    const recentCodesHtml = courseCodesList.slice(0, 15).map(item => {
      const statusBadge = item.used
        ? `<span style="background:#fee2e2;color:#991b1b;padding:2px 7px;border-radius:6px;font-weight:800;">مُستخدم (${escapeHTML(item.usedByEmail || "مستخدم")})</span>`
        : `<span style="background:#dcfce7;color:#166534;padding:2px 7px;border-radius:6px;font-weight:800;">متاح (${item.days} يوم)</span>`;

      return `
        <div class="gd-cc-item">
          <div>
            <strong style="direction:ltr;display:inline-block;font-size:13px;color:#b45309;">${escapeHTML(item.code)}</strong>
            ${item.note ? `<span style="color:#64748b;"> (${escapeHTML(item.note)})</span>` : ""}
            <div style="margin-top:3px;">${statusBadge}</div>
          </div>
          <div style="display:flex;gap:5px;">
            <button type="button" onclick="window.GEOAdminSegActions.copyCode('${escapeHTML(item.code)}')"
              style="background:#0f172a;color:#fbbf24;border:0;border-radius:7px;padding:5px 9px;font-size:11px;font-weight:800;cursor:pointer;">نسخ</button>
            <button type="button" onclick="window.GEOAdminSegActions.deleteCourseCode('${escapeHTML(item.code)}')"
              style="background:#dc2626;color:#fff;border:0;border-radius:7px;padding:5px 8px;font-size:11px;font-weight:800;cursor:pointer;">حذف</button>
          </div>
        </div>
      `;
    }).join("");

    return `
      <h3 class="gd-admin-title">إنشاء كود للكورسات (خاص بالأكاديمية)</h3>
      <p style="margin:4px 0 8px;font-size:12.5px;opacity:.85;">
        هذا الكود مخصص لفتح فيديوهات وملفات الكورسات في الأكاديمية فقط (منفصل عن اشتراك PRO).
      </p>

      <div class="gd-cc-grid">
        <div>
          <label style="font-size:11.5px;font-weight:800;">مدة تفعيل الكورسات:</label>
          <select id="gdCourseCodeDaysSelect" class="gd-cc-input" onchange="document.getElementById('gdCourseCodeCustomDays').style.display = this.value === 'custom' ? 'block' : 'none'">
            <option value="30">شهر واحد (30 يوم)</option>
            <option value="90">3 شهور (90 يوم)</option>
            <option value="180">6 شهور (180 يوم)</option>
            <option value="365">سنة كاملة (365 يوم)</option>
            <option value="3650">مفتوح (10 سنوات)</option>
            <option value="custom">مدة مخصصة بالأيام...</option>
          </select>
          <input type="number" id="gdCourseCodeCustomDays" class="gd-cc-input" placeholder="أدخل عدد الأيام" style="display:none;margin-top:6px;" min="1">
        </div>

        <div>
          <label style="font-size:11.5px;font-weight:800;">اسم الطالب / ملاحظة (اختياري):</label>
          <input type="text" id="gdCourseCodeNote" class="gd-cc-input" placeholder="مثال: م. محمد - كورس أوتوكاد">
        </div>
      </div>

      <button type="button" id="gdCreateCourseCodeBtn" onclick="window.GEOAdminSegActions.createCourseCode()"
        style="width:100%;background:#7c3aed;color:#ffffff;border:none;border-radius:11px;padding:11px;font-size:13.5px;font-weight:900;cursor:pointer;font-family:inherit;">
        إنشاء كود للكورسات الآن
      </button>

      ${lastGeneratedCourseCode ? `
        <div class="gd-cc-result-box">
          <div style="font-size:12px;color:#cbd5e1;">تم إنشاء كود الكورسات بنجاح:</div>
          <div class="gd-cc-code-text">${escapeHTML(lastGeneratedCourseCode)}</div>
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
            <button type="button" onclick="window.GEOAdminSegActions.copyCode('${escapeHTML(lastGeneratedCourseCode)}')"
              style="background:#e09f24;color:#0f172a;border:0;border-radius:8px;padding:7px 14px;font-size:12px;font-weight:900;cursor:pointer;">
              نسخ الكود
            </button>
            <a href="https://wa.me/?text=${encodeURIComponent("كود تفعيل الكورسات الخاص بك في منصة GeoDev Studio Pro:\n" + lastGeneratedCourseCode + "\nادخل على قسم الأكاديمية > الكورسات والدورات وأدخل الكود لفتح الفيديوهات.")}"
              target="_blank" rel="noopener"
              style="background:#16a34a;color:#fff;text-decoration:none;border-radius:8px;padding:7px 14px;font-size:12px;font-weight:900;">
              إرسال عبر واتساب
            </a>
          </div>
        </div>
      ` : ""}

      ${courseCodesList.length ? `
        <div style="margin-top:12px;font-size:12.5px;font-weight:900;">سجل أكواد الكورسات (${courseCodesList.length}):</div>
        <div class="gd-cc-list">${recentCodesHtml}</div>
      ` : ""}

      <hr style="border-color:#cbd5e1;margin:16px 0;">
      <h3 class="gd-admin-title">منح صلاحية منسق كورسات (يرفع كورسات ويرى الإحصائيات فقط)</h3>
      <p style="margin:4px 0 8px;font-size:12px;opacity:.85;">
        الحسابات المضافة هنا ترى إحصائيات الزوار وحركة الدخول وترفع المحاضرات فقط، ولا يمكنها إنشاء أي أكواد اشتراكات أو تعديل حسابات المستخدمين.
      </p>
      <div class="gd-cc-grid">
        <input type="email" id="gdCourseManagerEmail" class="gd-cc-input" placeholder="البريد الإلكتروني للمحاضر (Gmail)" style="direction:ltr;">
        <input type="text" id="gdCourseManagerName" class="gd-cc-input" placeholder="اسم المحاضر (مثال: م. عمرو أشرف)">
      </div>
      <button type="button" onclick="window.GEOAdminSegActions.addCourseManager()"
        style="width:100%;background:#0284c7;color:#fff;border:none;border-radius:11px;padding:10px;font-size:13px;font-weight:900;cursor:pointer;font-family:inherit;">
        منح صلاحية منسق كورسات لهذا الحساب
      </button>

      ${courseManagersList.length ? `
        <div class="gd-cc-list" style="margin-top:10px;">
          ${courseManagersList.map(m => `
            <div class="gd-cc-item">
              <div>
                <strong>${escapeHTML(m.name || "")}</strong>
                <div style="font-size:11px;color:#64748b;direction:ltr;">${escapeHTML(m.email)}</div>
              </div>
              <button type="button" onclick="window.GEOAdminSegActions.removeCourseManager('${escapeHTML(m.email)}')"
                style="background:#dc2626;color:#fff;border:0;border-radius:7px;padding:5px 9px;font-size:11px;font-weight:800;cursor:pointer;">
                سحب الصلاحية
              </button>
            </div>
          `).join("")}
        </div>
      ` : ""}
    `;
  }

  function getAdminAnchorElement() {
    const adminRoot = document.getElementById("adminPanel") || document.getElementById("admin") || document.getElementById("adminView");
    if (!adminRoot) return null;

    const cards = Array.from(adminRoot.querySelectorAll(".card, div"));
    const statsCard = cards.find(el => {
      const h = el.querySelector("h3, h4");
      return h && h.textContent && h.textContent.includes("إحصائيات المنصة");
    });

    return { adminRoot, statsCard };
  }

  function renderLoginLogoutDailyChart() {
    const anchor = getAdminAnchorElement();
    if (!anchor) return;

    let chartCard = document.getElementById("gdLoginLogoutChartCard");
    if (!chartCard) {
      chartCard = document.createElement("div");
      chartCard.id = "gdLoginLogoutChartCard";
      chartCard.className = "card";
      if (anchor.statsCard && anchor.statsCard.parentNode) {
        anchor.statsCard.insertAdjacentElement("afterend", chartCard);
      } else {
        anchor.adminRoot.prepend(chartCard);
      }
    }

    // دمج نشاط المستخدمين اليومي من بيانات الحسابات المدمجة إذا كانت gd_user_activity فارغة
    const fallbackByDate = new Map();
    mergedUsersList.forEach(u => {
      const ts = parseTimestampMs(u.lastActive || u.lastLogin || u.updatedAt || u.createdAt);
      if (!ts) return;
      const key = new Date(ts).toISOString().slice(0, 10);
      const cur = fallbackByDate.get(key) || { date: key, logins: 0, logouts: 0 };
      cur.logins++;
      fallbackByDate.set(key, cur);
    });

    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * DAY_MS);
      const key = d.toISOString().slice(0, 10);
      const label = `${d.getMonth() + 1}-${d.getDate()}`;
      const found = dailyActivityStats.find(x => x.date === key) || fallbackByDate.get(key) || { logins: 0, logouts: 0 };
      days.push({ label, logins: found.logins, logouts: found.logouts });
    }

    const maxVal = Math.max(1, ...days.map(d => Math.max(d.logins, d.logouts)));

    chartCard.innerHTML = `
      <div class="gd-admin-top-row" style="margin-bottom:4px;">
        <h3 class="gd-admin-title">الرسم البياني لحركة الدخول والخروج اليومية (آخر 7 أيام)</h3>
      </div>
      <div class="gd-chart-legend">
        <span style="color:#16a34a;">■ تسجيل الدخول / النشاط اليومي</span>
        <span style="color:#dc2626;">■ تسجيل الخروج / انتهاء الجلسة</span>
      </div>

      <div class="gd-chart-bars">
        ${days.map(d => {
          const hIn = Math.max(6, Math.round((d.logins / maxVal) * 82));
          const hOut = Math.max(6, Math.round((d.logouts / maxVal) * 82));
          return `
            <div class="gd-chart-col">
              <div class="gd-chart-num">${d.logins}/${d.logouts}</div>
              <div class="gd-chart-pair">
                <div class="gd-bar-login" style="height:${hIn}px" title="دخول: ${d.logins}"></div>
                <div class="gd-bar-logout" style="height:${hOut}px" title="خروج: ${d.logouts}"></div>
              </div>
              <div class="gd-chart-day">${d.label}</div>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  function mountCourseCodeGeneratorCard() {
    if (!isSuperAdmin) {
      const existing = document.getElementById("gdCourseCodeGenCard");
      if (existing) existing.remove();
      return;
    }

    const anchor = getAdminAnchorElement();
    if (!anchor) return;

    let card = document.getElementById("gdCourseCodeGenCard");
    if (!card) {
      card = document.createElement("div");
      card.id = "gdCourseCodeGenCard";
      card.className = "card";

      const cards = Array.from(anchor.adminRoot.querySelectorAll(".card, div"));
      const proCodeCard = cards.find(el => {
        const h = el.querySelector("h3, h4");
        return h && h.textContent && h.textContent.includes("إنشاء كود") && !h.textContent.includes("الكورسات");
      });

      if (proCodeCard && proCodeCard.parentNode) {
        proCodeCard.insertAdjacentElement("afterend", card);
      } else {
        anchor.adminRoot.appendChild(card);
      }
    }

    card.innerHTML = renderCourseCodeGeneratorHTML();
  }

  function renderAdminDashboard() {
    applyCourseManagerAdminViewRestrictions();
    renderLoginLogoutDailyChart();
    mountCourseCodeGeneratorCard();

    const anchor = getAdminAnchorElement();
    if (!anchor) return;

    let section = document.getElementById("gdAdminDashboardSection");
    if (!section) {
      section = document.createElement("div");
      section.id = "gdAdminDashboardSection";
      section.className = "card";

      const chartCard = document.getElementById("gdLoginLogoutChartCard");
      if (chartCard && chartCard.parentNode) {
        chartCard.insertAdjacentElement("afterend", section);
      } else {
        anchor.adminRoot.appendChild(section);
      }
    }

    const segments = {
      all_warehouse: { count: mergedUsersList.length, label: "إجمالي الحسابات المسجلة", sub: "العدد الكلي بالمنصة" },
      all_active: { count: 0, label: "الحسابات النشطة حالياً", sub: "مشتركون + تجريبي نشط" },
      pro: { count: 0, label: "حسابات الـ PRO", sub: "الاشتراك المدفوع" },
      pro_plus: { count: 0, label: "حسابات البرو بلس", sub: "باقة PRO Plus" },
      courses_active: { count: 0, label: "مشتركو الكورسات", sub: "مفعّل بكود الكورسات" },
      trial_active: { count: 0, label: "الحسابات التجريبية", sub: "فترة التجربة النشطة" },
      trial_expired: { count: 0, label: "بدون اشتراك نشط", sub: "منتهية / ملغاة" }
    };

    const now = Date.now();
    mergedUsersList.forEach(u => {
      const cat = categorizeUser(u);
      const coursesUntil = parseTimestampMs(u.courses_until);
      const hasCourses = Boolean(u.courses_active && (!coursesUntil || coursesUntil > now));
      if (hasCourses) segments.courses_active.count++;

      if (cat === "pro") segments.pro.count++;
      else if (cat === "pro_plus") segments.pro_plus.count++;
      else if (cat === "trial_active") segments.trial_active.count++;
      else segments.trial_expired.count++;

      if (cat === "pro" || cat === "pro_plus" || cat === "trial_active") {
        segments.all_active.count++;
      }
    });

    if (!isSuperAdmin && isCourseManager) {
      section.innerHTML = `
        <div class="gd-admin-top-row">
          <h3 class="gd-admin-title">مؤشرات وأحوال المنصة اليومية</h3>
          <span style="font-size:11.5px;font-weight:800;background:#e0f2fe;color:#075985;padding:4px 10px;border-radius:8px;">
            صلاحية منسق كورسات (عرض الإحصائيات وإضافة الدورات فقط)
          </span>
        </div>

        <div class="gd-segment-grid">
          ${Object.entries(segments)
            .map(
              ([, data]) => `
            <div class="gd-segment-card" style="cursor:default;">
              <div class="gd-segment-count">${data.count}</div>
              <div class="gd-segment-label">${data.label}</div>
              <div class="gd-segment-sub">${data.sub}</div>
            </div>
          `
            )
            .join("")}
        </div>
      `;
      return;
    }

    const categoryNames = {
      all_warehouse: "مخزن الحسابات الكلي",
      all_active: "الحسابات النشطة حالياً",
      pro: "حسابات الـ PRO",
      pro_plus: "حسابات البرو بلس (PRO Plus)",
      courses_active: "الحسابات المفعّل لها الكورسات",
      trial_active: "الحسابات التجريبية النشطة",
      trial_expired: "حسابات بدون اشتراك نشط"
    };

    const q = searchQuery.trim().toLowerCase();
    const filteredUsers = mergedUsersList.filter(u => {
      if (q) {
        const hay = `${u.name || ""} ${u.displayName || ""} ${u.email || ""} ${u.id || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (currentCategoryFilter === "all_warehouse") return true;
      const cat = categorizeUser(u);
      const coursesUntil = parseTimestampMs(u.courses_until);
      const hasCourses = Boolean(u.courses_active && (!coursesUntil || coursesUntil > now));

      if (currentCategoryFilter === "courses_active") return hasCourses;
      if (currentCategoryFilter === "all_active") {
        return cat === "pro" || cat === "pro_plus" || cat === "trial_active";
      }
      if (currentCategoryFilter === "trial_expired") {
        return cat === "trial_expired" || cat === "no_sub";
      }
      return cat === currentCategoryFilter;
    });

    const shownUsers = filteredUsers.slice(0, visibleLimit);

    section.innerHTML = `
      <div class="gd-admin-top-row">
        <h3 class="gd-admin-title">مخزن وتصنيف حسابات المنصة (${mergedUsersList.length} حساب)</h3>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" onclick="window.GEOAdminSegActions.forceRefreshNow()"
            style="background:#0284c7;color:#fff;border:0;border-radius:10px;padding:8px 12px;font-size:12px;font-weight:900;cursor:pointer;font-family:inherit;">
            تحديث القائمة
          </button>
          <button type="button" class="gd-bulk-fix-btn" onclick="window.GEOAdminSegActions.enforce3DaysOnOldUsers()">
            تصفية القدامى وضبط الجميع على 3 أيام
          </button>
        </div>
      </div>

      <div class="gd-segment-grid">
        ${Object.entries(segments)
          .map(
            ([key, data]) => `
          <div class="gd-segment-card ${currentCategoryFilter === key ? "active" : ""}" onclick="window.GEOAdminSegActions.setFilter('${key}')">
            <div class="gd-segment-count">${data.count}</div>
            <div class="gd-segment-label">${data.label}</div>
            <div class="gd-segment-sub">${data.sub}</div>
          </div>
        `
          )
          .join("")}
      </div>

      <input type="text" id="gdWarehouseSearchInput" class="gd-warehouse-search" placeholder="ابحث في مخزن الحسابات بالاسم أو البريد الإلكتروني..."
        value="${escapeHTML(searchQuery)}" oninput="window.GEOAdminSegActions.searchWarehouse(this.value)">

      <div class="gd-users-section-header">
        <span class="gd-users-section-title">${categoryNames[currentCategoryFilter]} (${filteredUsers.length} حساب)</span>
        ${currentCategoryFilter === "trial_expired" && filteredUsers.length ? `
          <button type="button" onclick="window.GEOAdminSegActions.openBulkProNotifyForInactive()"
            style="background:linear-gradient(135deg,#e09f24,#b45309);color:#141210;border:0;border-radius:9px;padding:7px 12px;font-size:12px;font-weight:900;cursor:pointer;font-family:inherit;">
            إرسال إشعار اشتراك PRO للكل (${filteredUsers.length})
          </button>
        ` : ""}
      </div>

      <div class="gd-user-cards-list">
        ${shownUsers
          .map(u => {
            const cat = categorizeUser(u);
            const coursesUntil = parseTimestampMs(u.courses_until);
            const hasCourses = Boolean(u.courses_active && (!coursesUntil || coursesUntil > now));

            let badgeHtml = "";
            if (cat === "pro") badgeHtml = `<span class="gd-badge active-pro">PRO فعال</span>`;
            else if (cat === "pro_plus") badgeHtml = `<span class="gd-badge active-plus">PRO Plus</span>`;
            else if (cat === "trial_active") badgeHtml = `<span class="gd-badge trial-active">تجريبي نشط</span>`;
            else badgeHtml = `<span class="gd-badge trial-expired">منتهي</span>`;

            const coursesBadge = hasCourses ? `<span class="gd-badge courses-ok">كورسات مفعّلة</span>` : "";

            const tEnd = parseTimestampMs(u.trial_end || u.trialEnd);
            const pEnd = parseTimestampMs(u.pro_until || u.proUntil || u.expiresAt);
            const trialEndStr = tEnd > 0 ? new Date(tEnd).toLocaleDateString("ar-EG") : "منتهية (0)";
            const proEndStr = pEnd > 0 ? new Date(pEnd).toLocaleDateString("ar-EG") : "لا يوجد";
            const coursesEndStr = hasCourses && coursesUntil > 0 ? new Date(coursesUntil).toLocaleDateString("ar-EG") : "غير مفعّلة";
            const docId = escapeHTML(u.uid || u.id || u.email);
            const userEmailSafe = escapeHTML(u.email || "");
            const isInactive = cat === "trial_expired" || cat === "no_sub";

            return `
            <div class="gd-admin-user-card">
              <div>
                <div class="gd-auc-header">
                  <span class="gd-auc-name">${escapeHTML(u.name || u.displayName || "مستخدم")}</span>
                  <div style="display:flex;gap:4px;flex-wrap:wrap;">${badgeHtml}${coursesBadge}</div>
                </div>
                <div class="gd-auc-email">${escapeHTML(u.email || docId)}</div>
                <div class="gd-auc-dates" style="margin-top: 6px;">
                  نهاية التجريبي: <b>${trialEndStr}</b><br>
                  نهاية البرو المدفوع: <b>${proEndStr}</b><br>
                  اشتراك الكورسات: <b>${coursesEndStr}</b>
                </div>
              </div>

              <div class="gd-auc-actions">
                <button type="button" class="gd-admin-btn upgrade-pro" onclick="window.GEOAdminSegActions.changePlan('${docId}', 'pro', '${userEmailSafe}')">تفعيل PRO</button>
                <button type="button" class="gd-admin-btn courses-btn" onclick="window.GEOAdminSegActions.toggleCoursesAccess('${docId}', ${!hasCourses}, '${userEmailSafe}')">
                  ${hasCourses ? "إلغاء الكورسات" : "تفعيل الكورسات"}
                </button>
                <button type="button" class="gd-admin-btn demote" onclick="window.GEOAdminSegActions.changePlan('${docId}', 'free', '${userEmailSafe}')">إلغاء الكل</button>
                ${isInactive && userEmailSafe ? `
                  <button type="button" class="gd-admin-btn notify-pro-btn" onclick="window.GEOAdminSegActions.openSingleProNotify('${userEmailSafe}')">
                    إرسال إشعار اشتراك PRO
                  </button>
                ` : ""}
              </div>
            </div>
          `;
          })
          .join("")}
      </div>

      ${filteredUsers.length > visibleLimit ? `
        <button type="button" onclick="window.GEOAdminSegActions.loadMore()"
          style="width:100%;margin-top:12px;padding:10px;border-radius:11px;border:1.5px solid #e09f24;background:#fffbeb;color:#0f172a;font-weight:900;cursor:pointer;font-family:inherit;">
          عرض المزيد من الحسابات (${filteredUsers.length - visibleLimit} متبقي)
        </button>
      ` : ""}
    `;
  }

  /* ============================================================================
     إرسال إشعارات اشتراك PRO للحسابات بدون اشتراك نشط (جماعي وفردي)
     ============================================================================ */
  const DEFAULT_PRO_NOTIFY_TITLE = "عرض تفعيل باقة PRO في GeoDev Studio Pro";
  const DEFAULT_PRO_NOTIFY_BODY =
    "انتهت الفترة التجريبية لحسابك — اشترك الآن في باقة PRO واستفد من خصم 20% للطلاب والخريجين لتفعيل محطة إكسيل المساحة وجميع الأدوات الهندسية.";

  async function dispatchProNotification(targetEmails, customTitle, customBody) {
    const cleanEmails = [...new Set((targetEmails || []).map(e => String(e || "").trim().toLowerCase()).filter(Boolean))];
    if (!cleanEmails.length) {
      notifyUser("لا توجد حسابات مستهدفة للإرسال", "warn");
      return;
    }

    let sentCount = 0;

    try {
      const db = getFirestoreDb();
      if (db) {
        const now = Date.now();
        const batchSize = 400;

        for (let i = 0; i < cleanEmails.length; i += batchSize) {
          const batch = db.batch();
          const slice = cleanEmails.slice(i, i + batchSize);
          slice.forEach(email => {
            const ref = db.collection("notifications").doc();
            batch.set(ref, {
              toEmail: email,
              target: email,
              title: customTitle,
              body: customBody,
              message: customBody,
              type: "pro_offer",
              actionUrl: "https://wa.me/201015912371",
              read: false,
              createdAt: now
            });
          });
          await batch.commit();
          sentCount += slice.length;
        }
      }
    } catch (err) {
      console.warn("Firestore notification batch error:", err);
    }

    try {
      if (typeof window.geoApi === "function") {
        await window.geoApi("/admin/notify", {
          method: "POST",
          body: {
            emails: cleanEmails,
            title: customTitle,
            body: customBody,
            type: "pro_offer"
          }
        }).catch(() => {});
      }
    } catch (_) {}

    notifyUser(`تم إرسال إشعار اشتراك PRO إلى ${sentCount || cleanEmails.length} حساب بنجاح`, "success");
  }

  function openSendProNotifyModal(targetEmails, labelText) {
    const old = document.getElementById("gdProNotifyModal");
    if (old) old.remove();

    const overlay = document.createElement("div");
    overlay.id = "gdProNotifyModal";
    overlay.style.cssText = `
      position: fixed; inset: 0; z-index: 999999;
      background: rgba(10, 9, 8, 0.88); backdrop-filter: blur(6px);
      display: flex; align-items: center; justify-content: center;
      padding: 16px; direction: rtl; font-family: inherit;
    `;

    overlay.innerHTML = `
      <div style="width:100%;max-width:440px;background:#1e1b18;border:2px solid #e09f24;border-radius:16px;padding:18px;color:#f5f5f4;box-shadow:0 20px 50px rgba(0,0,0,0.8);">
        <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #38332e;padding-bottom:10px;margin-bottom:12px;">
          <h3 style="margin:0;font-size:16px;font-weight:900;color:#fbbf24;">إرسال إشعار اشتراك PRO</h3>
          <button type="button" id="gdCloseProNotifyModal" style="background:#292524;color:#d6d3d1;border:1px solid #44403c;border-radius:8px;padding:4px 9px;cursor:pointer;">✕</button>
        </div>

        <div style="font-size:12px;color:#38bdf8;font-weight:800;margin-bottom:10px;">
          المستهدفون: ${escapeHTML(labelText)} (${targetEmails.length} حساب)
        </div>

        <label style="display:block;font-size:12px;font-weight:800;color:#fbbf24;margin-bottom:4px;">عنوان الإشعار:</label>
        <input id="gdProNotifyTitleInput" type="text" value="${escapeHTML(DEFAULT_PRO_NOTIFY_TITLE)}"
          style="width:100%;padding:10px;border-radius:10px;border:1px solid #44403c;background:#141210;color:#fff;margin-bottom:10px;font-family:inherit;">

        <label style="display:block;font-size:12px;font-weight:800;color:#fbbf24;margin-bottom:4px;">نص الإشعار:</label>
        <textarea id="gdProNotifyBodyInput" rows="4"
          style="width:100%;padding:10px;border-radius:10px;border:1px solid #44403c;background:#141210;color:#fff;margin-bottom:14px;font-family:inherit;">${escapeHTML(DEFAULT_PRO_NOTIFY_BODY)}</textarea>

        <div style="display:flex;gap:8px;">
          <button type="button" id="gdConfirmSendProNotifyBtn"
            style="flex:1;padding:11px;border-radius:10px;border:0;background:linear-gradient(135deg,#e09f24,#b45309);color:#141210;font-weight:900;font-size:13.5px;cursor:pointer;font-family:inherit;">
            إرسال الإشعار الآن
          </button>
          <button type="button" id="gdCancelProNotifyBtn"
            style="padding:11px 14px;border-radius:10px;border:1px solid #44403c;background:#292524;color:#a8a29e;font-weight:800;cursor:pointer;font-family:inherit;">
            إلغاء
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    const close = () => overlay.remove();
    document.getElementById("gdCloseProNotifyModal").onclick = close;
    document.getElementById("gdCancelProNotifyBtn").onclick = close;

    document.getElementById("gdConfirmSendProNotifyBtn").onclick = async () => {
      const title = document.getElementById("gdProNotifyTitleInput").value.trim() || DEFAULT_PRO_NOTIFY_TITLE;
      const body = document.getElementById("gdProNotifyBodyInput").value.trim() || DEFAULT_PRO_NOTIFY_BODY;
      close();
      await dispatchProNotification(targetEmails, title, body);
    };
  }

  async function fetchWorkerUsersIfAvailable(user) {
    if (!window.GEO_API || !user) return;
    try {
      const token = await user.getIdToken();
      const endpoints = ["/admin/users", "/admin/stats"];
      for (const ep of endpoints) {
        const res = await fetch(window.GEO_API + ep, {
          headers: { Authorization: "Bearer " + token }
        });
        if (!res.ok) continue;
        const data = await res.json().catch(() => ({}));
        const list = Array.isArray(data) ? data : Array.isArray(data.users) ? data.users : [];
        if (list.length) {
          workerUsersMap.clear();
          list.forEach(item => {
            const key = String(item.email || item.uid || item.id || "").toLowerCase();
            if (key) {
              workerUsersMap.set(key, {
                id: item.uid || item.id || key,
                uid: item.uid || item.id || "",
                email: item.email || "",
                name: item.name || item.displayName || "",
                plan: item.plan || (item.isPro ? "pro" : ""),
                isPro: Boolean(item.isPro || item.pro),
                pro_until: item.pro_until || item.proUntil || item.expiresAt || 0,
                trial_end: item.trial_end || item.trialEnd || 0,
                createdAt: item.createdAt || 0
              });
            }
          });
          rebuildMergedUsers(false);
          break;
        }
      }
    } catch (_) {}
  }

  function fetchAllUsersAndActivityLive(user) {
    const db = getFirestoreDb();
    if (!db) return;

    let firstUsersLoad = true;
    db.collection("users").onSnapshot(
      snap => {
        firestoreUsersMap.clear();
        snap.forEach(doc => {
          const d = doc.data();
          const key = String(d.email || doc.id).toLowerCase();
          firestoreUsersMap.set(key, { id: doc.id, uid: doc.id, ...d });
        });
        rebuildMergedUsers(firstUsersLoad);
        firstUsersLoad = false;
      },
      () => {}
    );

    db.collection("gd_user_activity")
      .limit(500)
      .onSnapshot(
        snap => {
          const byDate = new Map();
          snap.forEach(doc => {
            const d = doc.data();
            const ts = parseTimestampMs(d.timestamp || d.updatedAt || d.createdAt || d.loginAt);
            if (!ts) return;
            const dateKey = new Date(ts).toISOString().slice(0, 10);
            const cur = byDate.get(dateKey) || { date: dateKey, logins: 0, logouts: 0 };
            const type = String(d.type || d.action || d.event || "login").toLowerCase();
            if (type.includes("logout") || type.includes("exit") || type.includes("خروج")) {
              cur.logouts++;
            } else {
              cur.logins++;
            }
            byDate.set(dateKey, cur);
          });
          dailyActivityStats = Array.from(byDate.values());
          renderLoginLogoutDailyChart();
        },
        () => {}
      );

    if (isSuperAdmin) {
      db.collection("geodev_course_codes")
        .orderBy("createdAt", "desc")
        .onSnapshot(
          snap => {
            courseCodesList = [];
            snap.forEach(doc => {
              courseCodesList.push({ id: doc.id, ...doc.data() });
            });
            mountCourseCodeGeneratorCard();
          },
          () => {}
        );

      db.collection("geodev_course_managers")
        .onSnapshot(
          snap => {
            courseManagersList = [];
            snap.forEach(doc => {
              courseManagersList.push({ id: doc.id, ...doc.data() });
            });
            mountCourseCodeGeneratorCard();
          },
          () => {}
        );
    }

    fetchWorkerUsersIfAvailable(user);
  }

  window.GEOAdminSegActions = {
    forceRefreshNow() {
      lastTouchInteractionAt = 0;
      renderAdminDashboard();
      notifyUser("تم تحديث قائمة الحسابات والإحصائيات", "success");
    },

    setFilter(key) {
      currentCategoryFilter = key;
      visibleLimit = 30;
      renderAdminDashboard();
    },

    searchWarehouse(val) {
      searchQuery = val || "";
      visibleLimit = 30;
      renderAdminDashboard();
      const inp = document.getElementById("gdWarehouseSearchInput");
      if (inp) {
        inp.focus();
        inp.setSelectionRange(inp.value.length, inp.value.length);
      }
    },

    loadMore() {
      visibleLimit += 40;
      renderAdminDashboard();
    },

    openBulkProNotifyForInactive() {
      if (!isSuperAdmin) return;
      const inactiveEmails = mergedUsersList
        .filter(u => {
          const cat = categorizeUser(u);
          const em = String(u.email || "").trim().toLowerCase();
          return em && em !== ADMIN_EMAIL && (cat === "trial_expired" || cat === "no_sub");
        })
        .map(u => String(u.email).trim().toLowerCase());

      openSendProNotifyModal(inactiveEmails, "جميع الحسابات بدون اشتراك نشط");
    },

    openSingleProNotify(email) {
      if (!isSuperAdmin || !email) return;
      openSendProNotifyModal([email], email);
    },

    async createCourseCode() {
      if (!isSuperAdmin) return;
      const db = getFirestoreDb();
      if (!db) return alert("قاعدة البيانات غير متصلة.");

      const sel = document.getElementById("gdCourseCodeDaysSelect");
      const customInput = document.getElementById("gdCourseCodeCustomDays");
      const noteInput = document.getElementById("gdCourseCodeNote");
      const btn = document.getElementById("gdCreateCourseCodeBtn");

      let days = 30;
      if (sel && sel.value === "custom") {
        days = parseInt(customInput?.value || "0", 10);
        if (!days || days < 1) return alert("من فضلك أدخل عدد أيام صحيح.");
      } else if (sel) {
        days = parseInt(sel.value || "30", 10);
      }

      const note = (noteInput?.value || "").trim();
      const newCode = generateRandomCourseCode();

      if (btn) {
        btn.disabled = true;
        btn.textContent = "جاري إنشاء الكود...";
      }

      try {
        await db.collection("geodev_course_codes").doc(newCode).set({
          code: newCode,
          days: days,
          note: note,
          used: false,
          usedBy: "",
          usedByEmail: "",
          createdBy: ADMIN_EMAIL,
          createdAt: Date.now()
        });

        lastGeneratedCourseCode = newCode;
        if (noteInput) noteInput.value = "";
        mountCourseCodeGeneratorCard();
        notifyUser("تم إنشاء كود الكورسات بنجاح.", "success");
      } catch (err) {
        alert("حدث خطأ أثناء إنشاء كود الكورسات: " + err.message);
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.textContent = "إنشاء كود للكورسات الآن";
        }
      }
    },

    copyCode(code) {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(code).catch(() => {});
      }
      notifyUser("تم نسخ الكود: " + code, "success");
    },

    async deleteCourseCode(code) {
      if (!isSuperAdmin) return;
      const db = getFirestoreDb();
      if (!db || !confirm("حذف كود الكورسات " + code + " نهائياً؟")) return;
      try {
        await db.collection("geodev_course_codes").doc(code).delete();
      } catch (err) {
        alert("تعذر الحذف: " + err.message);
      }
    },

    async addCourseManager() {
      if (!isSuperAdmin) return;
      const db = getFirestoreDb();
      if (!db) return;
      const emailInput = document.getElementById("gdCourseManagerEmail");
      const nameInput = document.getElementById("gdCourseManagerName");
      const email = String(emailInput?.value || "").trim().toLowerCase();
      const name = String(nameInput?.value || "").trim();

      if (!email || !email.includes("@")) {
        return alert("من فضلك أدخل بريد إلكتروني صحيح.");
      }

      try {
        await db.collection("geodev_course_managers").doc(email).set({
          email: email,
          name: name || email.split("@")[0],
          enabled: true,
          addedBy: ADMIN_EMAIL,
          createdAt: Date.now()
        });
        if (emailInput) emailInput.value = "";
        if (nameInput) nameInput.value = "";
        notifyUser("تم منح صلاحية منسق الكورسات للحساب بنجاح.", "success");
      } catch (err) {
        alert("خطأ: " + err.message);
      }
    },

    async removeCourseManager(email) {
      if (!isSuperAdmin) return;
      const db = getFirestoreDb();
      if (!db || !confirm("هل تريد سحب صلاحية منسق الكورسات من " + email + "؟")) return;
      try {
        await db.collection("geodev_course_managers").doc(email).delete();
        notifyUser("تم سحب الصلاحية بنجاح.", "success");
      } catch (err) {
        alert("خطأ: " + err.message);
      }
    },

    async toggleCoursesAccess(userId, enable, email) {
      if (!isSuperAdmin) return;
      const db = getFirestoreDb();
      if (!db) return;
      try {
        await db.collection("users").doc(userId).set(
          {
            email: email || "",
            courses_active: Boolean(enable),
            courses_until: enable ? Date.now() + 30 * DAY_MS : 0,
            updatedAt: Date.now()
          },
          { merge: true }
        );
        notifyUser(enable ? "تم تفعيل الكورسات لهذا الحساب (30 يوم)." : "تم إلغاء اشتراك الكورسات للحساب.", "success");
        setTimeout(() => renderAdminDashboard(), 200);
      } catch (err) {
        alert("فشل التحديث: " + err.message);
      }
    },

    async changePlan(userId, planType, email) {
      if (!isSuperAdmin) return;
      const db = getFirestoreDb();
      if (!db) return;

      const userRef = db.collection("users").doc(userId);
      let updateData = {};

      if (planType === "pro") {
        updateData = {
          email: email || "",
          plan: "pro",
          isPro: true,
          pro_until: Date.now() + 30 * DAY_MS,
          proUntil: Date.now() + 30 * DAY_MS,
          trial_end: 0,
          trialEnd: 0,
          updatedAt: Date.now()
        };
      } else {
        updateData = {
          email: email || "",
          plan: "free",
          isPro: false,
          pro_until: 0,
          proUntil: 0,
          trial_end: 0,
          trialEnd: 0,
          trial_days: 0,
          courses_active: false,
          courses_until: 0,
          updatedAt: Date.now()
        };
      }

      try {
        await userRef.set(updateData, { merge: true });
        notifyUser(planType === "pro" ? "تم تفعيل اشتراك PRO للحساب بنجاح." : "تم إلغاء اشتراك الحساب.", "success");
        setTimeout(() => renderAdminDashboard(), 200);
      } catch (err) {
        alert("فشل تحديث الحساب: " + err.message);
      }
    },

    async enforce3DaysOnOldUsers() {
      if (!isSuperAdmin) return;
      const db = getFirestoreDb();
      if (!db) return;
      if (!confirm("هل تريد تصفية جميع الحسابات القديمة ذات الـ 30 يوماً وتقليص أقصى فترة تجريبية غير مدفوعة إلى 3 أيام فقط؟")) return;

      const now = Date.now();
      const maxAllowedTrial = now + 3 * DAY_MS;
      let updatedCount = 0;

      for (const u of mergedUsersList) {
        const email = String(u.email || "").toLowerCase();
        if (email === ADMIN_EMAIL) continue;

        const cat = categorizeUser(u);
        if (cat === "pro" || cat === "pro_plus") continue;

        const tEnd = parseTimestampMs(u.trial_end || u.trialEnd);
        if (tEnd > maxAllowedTrial) {
          const docId = u.uid || u.id || email;
          await db.collection("users").doc(docId).set(
            {
              email: email,
              plan: "free",
              isPro: false,
              pro_until: 0,
              trial_end: 0,
              trialEnd: 0,
              trial_days: 3,
              updatedAt: now
            },
            { merge: true }
          );
          updatedCount++;
        }
      }

      alert(`تم تحديث وتصفية ${updatedCount} حساب بنجاح.`);
      renderAdminDashboard();
    }
  };

  function checkAdminOrCourseManager() {
    if (window.firebase && firebase.apps && firebase.apps.length) {
      firebase.auth().onAuthStateChanged(async user => {
        isSuperAdmin = Boolean(user && user.email && user.email.toLowerCase() === ADMIN_EMAIL);
        isCourseManager = false;

        if (!isSuperAdmin && user && user.email) {
          const db = getFirestoreDb();
          if (db) {
            try {
              const snap = await db.collection("geodev_course_managers").doc(user.email.toLowerCase()).get();
              if (snap.exists && snap.data().enabled === true) {
                isCourseManager = true;
              }
            } catch (_) {}
          }
        }

        if (isSuperAdmin || isCourseManager) {
          injectStyles();
          fetchAllUsersAndActivityLive(user);
          setTimeout(() => {
            renderLoginLogoutDailyChart();
            renderAdminDashboard();
          }, 700);
        } else {
          document.body.classList.remove("gd-course-mgr-restricted");
          ["gdLoginLogoutChartCard", "gdAdminDashboardSection", "gdCourseCodeGenCard"].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.remove();
          });
        }
      });
      return true;
    }
    return false;
  }

  function init() {
    // تتبع لمس المستخدم للوحة لتأجيل التحديث الخلفي أثناء النقر
    document.addEventListener("pointerdown", e => {
      if (e.target.closest("#gdAdminDashboardSection, #gdCourseCodeGenCard")) {
        lastTouchInteractionAt = Date.now();
      }
    }, true);

    if (!checkAdminOrCourseManager()) {
      const iv = setInterval(() => {
        if (checkAdminOrCourseManager()) clearInterval(iv);
      }, 400);
      setTimeout(() => clearInterval(iv), 10000);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
