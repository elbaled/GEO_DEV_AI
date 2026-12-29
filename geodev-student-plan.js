/* ============================================================================
   GeoDev Student Plan & Activation Codes (V1.0)
   - يضيف باقة STUDENT بجانب PRO و TRIAL
   - إصدار أكواد طلابية (STU-XXXX-XXXX) من لوحة الإدارة (مدة محددة أو مخصصة)
   - تفعيل الكود تلقائياً من نفس خانة تفعيل الأكواد (proCode / pfCode) أو زر تفعيل مخصص
   - إظهار شارة STUDENT في الهيدر العلوي والقائمة الجانبية والملف الشخصي مع عداد المدة
   - عرض وتصفية جميع حسابات الطلاب في لوحة الإدارة + منح/إلغاء STUDENT مباشرة
   ============================================================================ */
(function () {
  "use strict";
  if (window.GeoDevStudentPlanV1Init) return;
  window.GeoDevStudentPlanV1Init = true;

  const ADMIN_EMAIL = "eng.ahmedsamir.gis@gmail.com";
  const DAY_MS = 24 * 60 * 60 * 1000;
  const STUDENT_CACHE_KEY = "gd_student_status_v1";

  let currentUser = null;
  let isAdminUser = false;
  let studentUntilMs = 0;
  let studentCodesList = [];
  let studentUsersList = [];
  let lastGeneratedStudentCode = "";

  function getDb() {
    try {
      if (window.firebase && typeof firebase.firestore === "function") {
        return firebase.firestore();
      }
    } catch (_) {}
    return null;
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

  function parseMs(val) {
    if (!val) return 0;
    if (typeof val === "number") return val < 1e12 ? val * 1000 : val;
    if (typeof val.toMillis === "function") return val.toMillis();
    if (val.seconds) return val.seconds * 1000;
    const p = Date.parse(String(val));
    return isNaN(p) ? 0 : p;
  }

  function notify(msg, type = "info") {
    if (typeof window.toast === "function") window.toast(msg, type);
    else alert(msg);
  }

  function formatCountdown(ms) {
    const s = Math.max(0, (ms / 1000) | 0);
    const d = (s / 86400) | 0;
    const h = ((s % 86400) / 3600) | 0;
    const m = ((s % 3600) / 60) | 0;
    return d > 0 ? `${d}d ${h}h ${m}m` : h > 0 ? `${h}h ${m}m ${s % 60}s` : `${m}m ${s % 60}s`;
  }

  function loadLocalStudentCache() {
    try {
      const em = (sessionStorage.getItem("gd_email") || "").toLowerCase();
      if (!em) return 0;
      const cache = JSON.parse(localStorage.getItem(STUDENT_CACHE_KEY) || "{}");
      return Number(cache[em] || 0);
    } catch (_) {
      return 0;
    }
  }

  function saveLocalStudentCache(email, untilMs) {
    try {
      if (!email) return;
      const cache = JSON.parse(localStorage.getItem(STUDENT_CACHE_KEY) || "{}");
      cache[email.toLowerCase()] = Number(untilMs || 0);
      localStorage.setItem(STUDENT_CACHE_KEY, JSON.stringify(cache));
    } catch (_) {}
  }

  function isStudentActive() {
    if (isAdminUser || sessionStorage.getItem("gd_role") === "admin") return false;
    const until = Math.max(studentUntilMs, loadLocalStudentCache());
    return until > Date.now();
  }

  function getActiveStudentUntil() {
    return Math.max(studentUntilMs, loadLocalStudentCache());
  }

  function generateStudentCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const part = len => Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
    return `STU-${part(4)}-${part(4)}`;
  }

  /* ---------- 1. تنسيقات شارة STUDENT ---------- */
  function injectStyles() {
    if (document.getElementById("gdStudentPlanStyles")) return;
    const st = document.createElement("style");
    st.id = "gdStudentPlanStyles";
    st.textContent = `
      .plan-b.student {
        background: linear-gradient(135deg, #0284c7, #2563eb) !important;
        color: #ffffff !important;
        border: 1px solid #38bdf8;
        box-shadow: 0 2px 8px rgba(56, 189, 248, 0.35);
      }
      #gdStudentAdminCard {
        direction: rtl;
        text-align: right;
        background: var(--cd, #1e1b18);
        border: 1.5px solid #38bdf8;
        border-radius: 14px;
        padding: 14px;
        margin-bottom: 14px;
      }
      .gd-stu-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
        gap: 8px;
        margin: 10px 0;
      }
      .gd-stu-code-result {
        background: #0f172a;
        border: 2px dashed #38bdf8;
        border-radius: 12px;
        padding: 12px;
        margin-top: 10px;
        text-align: center;
      }
      .gd-stu-code-text {
        font-family: 'Fira Code', monospace;
        font-size: 20px;
        font-weight: 900;
        color: #38bdf8;
        direction: ltr;
        letter-spacing: 1.5px;
        display: inline-block;
        margin: 6px 0;
        user-select: all;
      }
      .gd-stu-list {
        max-height: 240px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 7px;
        margin-top: 10px;
      }
      .gd-stu-item {
        background: var(--bg, #141210);
        border: 1px solid var(--ln, #38332e);
        border-radius: 10px;
        padding: 8px 10px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 6px;
        font-size: 12px;
      }
      .gd-stu-badge {
        display: inline-block;
        background: #0284c7;
        color: #fff;
        font-size: 10px;
        font-weight: 900;
        padding: 2px 8px;
        border-radius: 99px;
      }
    `;
    document.head.appendChild(st);
  }

  /* ---------- 2. تحديث الشارة العلوية والعداد ---------- */
  function updateStudentBadgesAndTimer() {
    if (!isStudentActive()) return;

    const until = getActiveStudentUntil();
    const remMs = until - Date.now();
    const cdStr = formatCountdown(remMs);

    ["planBadge", "dPlan", "pfPlan"].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.textContent = "STUDENT";
        el.className = "plan-b student";
      }
    });

    ["gdCd", "dCd", "pfCd"].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.textContent = cdStr;
        el.style.color = "#38bdf8";
      }
    });

    const pfEnd = document.getElementById("pfEnd");
    if (pfEnd) {
      pfEnd.textContent = "حساب STUDENT فعّال — ينتهي في: " + new Date(until).toLocaleString("ar-EG");
    }
  }

  /* ---------- 3. دمج STUDENT مع دوال الصلاحيات proLeft / isPro / refreshUI ---------- */
  function hookPlanFunctions() {
    if (window._gdStudentHooksApplied) return;
    window._gdStudentHooksApplied = true;

    const origProLeft = window.proLeft;
    window.proLeft = function () {
      if (typeof window.isAdm === "function" && window.isAdm()) return 1e12;
      if (isStudentActive()) {
        return Math.max(0, getActiveStudentUntil() - Date.now());
      }
      return typeof origProLeft === "function" ? origProLeft.apply(this, arguments) : 0;
    };

    const origIsPro = window.isPro;
    window.isPro = function () {
      if (isStudentActive()) return true;
      return typeof origIsPro === "function" ? origIsPro.apply(this, arguments) : false;
    };

    const origRefreshUI = window.refreshUI;
    window.refreshUI = function () {
      if (typeof origRefreshUI === "function") origRefreshUI.apply(this, arguments);
      updateStudentBadgesAndTimer();
    };

    // اعتراض redeem() لتفعيل أكواد STU-XXXX-XXXX تلقائياً من نفس خانة الكود
    const origRedeem = window.redeem;
    window.redeem = async function (inputId) {
      const el = document.getElementById(inputId || "proCode");
      const rawCode = String(el ? el.value : "").trim().toUpperCase();

      if (rawCode.startsWith("STU-")) {
        await window.GDStudentActions.redeemStudentCode(rawCode, el);
        return;
      }

      if (typeof origRedeem === "function") {
        return origRedeem.apply(this, arguments);
      }
    };
  }

  /* ---------- 4. لوحة إدارة أكواد وحسابات الطلاب ---------- */
  function renderStudentAdminCard() {
    if (!isAdminUser && sessionStorage.getItem("gd_role") !== "admin") return;

    const adminPanel = document.getElementById("adminPanel");
    if (!adminPanel) return;

    let card = document.getElementById("gdStudentAdminCard");
    if (!card) {
      card = document.createElement("div");
      card.id = "gdStudentAdminCard";
      card.className = "card";
      const anchor = document.getElementById("gdCourseCodeGenCard") || adminPanel.firstElementChild;
      if (anchor && anchor.parentNode) {
        anchor.insertAdjacentElement("afterend", card);
      } else {
        adminPanel.appendChild(card);
      }
    }

    const codesHtml = studentCodesList.slice(0, 20).map(item => {
      const status = item.used
        ? `<span style="color:#f87171;font-weight:800;">مُستخدم (${escapeHTML(item.usedByEmail || "طالب")})</span>`
        : `<span style="color:#4ade80;font-weight:800;">متاح (${item.days} يوم)</span>`;

      return `
        <div class="gd-stu-item">
          <div>
            <b style="color:#38bdf8;direction:ltr;display:inline-block;">${escapeHTML(item.code)}</b>
            ${item.note ? `<span class="mt"> (${escapeHTML(item.note)})</span>` : ""}
            <div style="margin-top:2px;">${status}</div>
          </div>
          <div style="display:flex;gap:5px;">
            <button type="button" class="k" style="padding:4px 8px;font-size:11px;" onclick="window.GDStudentActions.copyCode('${escapeHTML(item.code)}')">نسخ</button>
            <button type="button" class="r" style="padding:4px 8px;font-size:11px;" onclick="window.GDStudentActions.deleteCode('${escapeHTML(item.code)}')">حذف</button>
          </div>
        </div>
      `;
    }).join("");

    const activeStudentsHtml = studentUsersList.map(u => {
      const untilMs = parseMs(u.student_until || u.studentUntil);
      const isLive = untilMs > Date.now();
      const endStr = untilMs > 0 ? new Date(untilMs).toLocaleDateString("ar-EG") : "غير محدد";
      return `
        <div class="gd-stu-item">
          <div>
            <span class="gd-stu-badge">STUDENT</span>
            <b style="margin-right:6px;">${escapeHTML(u.name || u.displayName || "طالب")}</b>
            <div class="mt" style="direction:ltr;text-align:right;">${escapeHTML(u.email || u.id)}</div>
            <div class="mt">${isLive ? "فعّال حتى: " : "منتهي منذ: "}${endStr}</div>
          </div>
          <button type="button" class="r" style="padding:5px 9px;font-size:11px;" onclick="window.GDStudentActions.revokeStudent('${escapeHTML(u.id)}','${escapeHTML(u.email || "")}')">إلغاء STUDENT</button>
        </div>
      `;
    }).join("");

    card.innerHTML = `
      <h3 style="color:#38bdf8;margin-top:0;">إدارة باقة الطلاب (STUDENT) وأكواد التفعيل</h3>
      <p class="mt" style="margin-bottom:8px;">
        أصدر كوداً طلابياً يبدأ بـ <b class="c">STU-</b>. عند تفعيله يظهر للمستخدم في الأعلى شارة <b style="color:#38bdf8;">STUDENT</b> وتُفتح له أدوات المنصة طوال مدة الكود.
      </p>

      <div class="gd-stu-grid">
        <div>
          <label class="mt">مدة صلاحية كود الطالب:</label>
          <select id="gdStuDaysSelect" onchange="document.getElementById('gdStuCustomDays').style.display = this.value === 'custom' ? 'block' : 'none'">
            <option value="30">شهر واحد (30 يوم)</option>
            <option value="90">فصل دراسي (90 يوم)</option>
            <option value="180">6 شهور (180 يوم)</option>
            <option value="365">سنة دراسية (365 يوم)</option>
            <option value="custom">مدة مخصصة بالأيام...</option>
          </select>
          <input type="number" id="gdStuCustomDays" placeholder="أدخل عدد الأيام" min="1" style="display:none;margin-top:4px;">
        </div>
        <div>
          <label class="mt">اسم الطالب / الكلية (اختياري):</label>
          <input type="text" id="gdStuNoteInput" placeholder="مثال: م. أحمد - آداب مساحة">
        </div>
      </div>

      <button type="button" id="gdGenStuCodeBtn" style="width:100%;background:linear-gradient(135deg,#0284c7,#2563eb);padding:11px;font-size:13px;" onclick="window.GDStudentActions.createCode()">
        إنشاء كود STUDENT الآن
      </button>

      ${lastGeneratedStudentCode ? `
        <div class="gd-stu-code-result">
          <div class="mt">تم إنشاء كود STUDENT بنجاح:</div>
          <div class="gd-stu-code-text">${escapeHTML(lastGeneratedStudentCode)}</div>
          <div class="row" style="justify-content:center;gap:8px;">
            <button type="button" class="a" onclick="window.GDStudentActions.copyCode('${escapeHTML(lastGeneratedStudentCode)}')">نسخ الكود</button>
            <a class="g" style="padding:8px 12px;border-radius:8px;text-decoration:none;color:#fff;font-weight:700;font-size:12px;"
               target="_blank" rel="noopener"
               href="https://wa.me/?text=${encodeURIComponent("كود تفعيل حساب الطالب (STUDENT) في منصة GeoDev Studio Pro:\n" + lastGeneratedStudentCode + "\nادخل على الملف الشخصي أو نافذة التفعيل وأدخل الكود لتظهر لك شارة STUDENT فوراً.")}">
              إرسال عبر واتساب
            </a>
          </div>
        </div>
      ` : ""}

      <hr style="border:0;border-top:1px solid var(--ln);margin:14px 0;">
      <b style="color:#38bdf8;font-size:13px;">حسابات الطلاب المسجلة (${studentUsersList.length})</b>
      <div class="gd-stu-list">
        ${activeStudentsHtml || '<div class="mt">لا توجد حسابات STUDENT مفعّلة حالياً.</div>'}
      </div>

      <hr style="border:0;border-top:1px solid var(--ln);margin:14px 0;">
      <b style="font-size:13px;">سجل أكواد STUDENT (${studentCodesList.length})</b>
      <div class="gd-stu-list">
        ${codesHtml || '<div class="mt">لم يتم إنشاء أكواد طلابية بعد.</div>'}
      </div>
    `;
  }

  /* ---------- 5. عمليات الأكواد والحسابات (Firestore) ---------- */
  window.GDStudentActions = {
    async createCode() {
      const db = getDb();
      if (!db) return notify("قاعدة البيانات غير متصلة", "error");

      const sel = document.getElementById("gdStuDaysSelect");
      const customInp = document.getElementById("gdStuCustomDays");
      const noteInp = document.getElementById("gdStuNoteInput");
      const btn = document.getElementById("gdGenStuCodeBtn");

      let days = 30;
      if (sel && sel.value === "custom") {
        days = parseInt(customInp?.value || "0", 10);
        if (!days || days < 1) return notify("أدخل عدد أيام صحيح", "warn");
      } else if (sel) {
        days = parseInt(sel.value || "30", 10);
      }

      const code = generateStudentCode();
      const note = String(noteInp?.value || "").trim();

      if (btn) {
        btn.disabled = true;
        btn.textContent = "جاري إنشاء الكود...";
      }

      try {
        await db.collection("geodev_student_codes").doc(code).set({
          code,
          days,
          note,
          used: false,
          usedBy: "",
          usedByEmail: "",
          createdBy: ADMIN_EMAIL,
          createdAt: Date.now()
        });
        lastGeneratedStudentCode = code;
        if (noteInp) noteInp.value = "";
        notify("تم إنشاء كود STUDENT بنجاح", "success");
        renderStudentAdminCard();
      } catch (err) {
        notify("تعذر إنشاء الكود: " + err.message, "error");
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.textContent = "إنشاء كود STUDENT الآن";
        }
      }
    },

    async redeemStudentCode(code, inputEl) {
      const db = getDb();
      const user = currentUser || (window.firebase && firebase.auth && firebase.auth().currentUser);
      if (!db || !user) return notify("سجّل دخولك أولاً لتفعيل كود الطالب", "warn");

      try {
        const ref = db.collection("geodev_student_codes").doc(code);
        const snap = await ref.get();
        if (!snap.exists) return notify("كود STUDENT غير صحيح", "error");

        const data = snap.data();
        if (data.used) return notify("تم استخدام هذا الكود من قبل", "warn");

        const days = Number(data.days || 30);
        const baseTime = Math.max(Date.now(), studentUntilMs);
        const newUntil = baseTime + days * DAY_MS;

        await ref.set({
          used: true,
          usedBy: user.uid,
          usedByEmail: user.email || "",
          usedAt: Date.now()
        }, { merge: true });

        await db.collection("users").doc(user.uid).set({
          email: user.email || "",
          name: sessionStorage.getItem("gd_name") || user.displayName || "",
          plan: "student",
          isStudent: true,
          isPro: true,
          student_until: newUntil,
          studentUntil: newUntil,
          pro_until: newUntil,
          proUntil: newUntil,
          updatedAt: Date.now()
        }, { merge: true });

        studentUntilMs = newUntil;
        saveLocalStudentCache(user.email, newUntil);
        if (inputEl) inputEl.value = "";

        updateStudentBadgesAndTimer();
        if (typeof window.refreshUI === "function") window.refreshUI();
        document.getElementById("proM")?.remove();
        notify(`تم تفعيل حساب STUDENT بنجاح لمدة ${days} يوم`, "success");
      } catch (err) {
        notify("خطأ أثناء تفعيل الكود: " + err.message, "error");
      }
    },

    async revokeStudent(uid, email) {
      const db = getDb();
      if (!db || !confirm("إلغاء باقة STUDENT من الحساب " + (email || uid) + "؟")) return;
      try {
        await db.collection("users").doc(uid).set({
          plan: "free",
          isStudent: false,
          isPro: false,
          student_until: 0,
          studentUntil: 0,
          pro_until: 0,
          proUntil: 0,
          updatedAt: Date.now()
        }, { merge: true });
        notify("تم إلغاء باقة STUDENT بنجاح", "success");
      } catch (err) {
        notify("تعذر الإلغاء: " + err.message, "error");
      }
    },

    copyCode(code) {
      if (navigator.clipboard) navigator.clipboard.writeText(code).catch(() => {});
      notify("تم نسخ الكود: " + code, "success");
    },

    async deleteCode(code) {
      const db = getDb();
      if (!db || !confirm("حذف الكود " + code + " نهائياً؟")) return;
      try {
        await db.collection("geodev_student_codes").doc(code).delete();
        notify("تم حذف الكود", "info");
      } catch (err) {
        notify("تعذر الحذف: " + err.message, "error");
      }
    }
  };

  /* ---------- 6. المزامنة مع Firebase عند الدخول ---------- */
  function attachFirestoreListeners(user) {
    const db = getDb();
    if (!db || !user) return;

    // قراءة حالة الطالب للمستخدم الحالي
    db.collection("users").doc(user.uid).onSnapshot(snap => {
      if (!snap.exists) return;
      const d = snap.data() || {};
      const plan = String(d.plan || "").toLowerCase();
      const until = parseMs(d.student_until || d.studentUntil || (plan === "student" ? (d.pro_until || d.proUntil) : 0));

      if ((d.isStudent === true || plan === "student") && until > Date.now()) {
        studentUntilMs = until;
        saveLocalStudentCache(user.email, until);
      } else if (!d.isStudent && plan !== "student") {
        studentUntilMs = 0;
        saveLocalStudentCache(user.email, 0);
      }
      updateStudentBadgesAndTimer();
    }, () => {});

    // مستمعات لوحة الإدارة فقط
    if (isAdminUser) {
      db.collection("geodev_student_codes")
        .orderBy("createdAt", "desc")
        .onSnapshot(snap => {
          studentCodesList = [];
          snap.forEach(doc => studentCodesList.push({ id: doc.id, ...doc.data() }));
          renderStudentAdminCard();
        }, () => {});

      db.collection("users")
        .where("isStudent", "==", true)
        .onSnapshot(snap => {
          studentUsersList = [];
          snap.forEach(doc => studentUsersList.push({ id: doc.id, ...doc.data() }));
          renderStudentAdminCard();
        }, () => {});
    }
  }

  function init() {
    injectStyles();
    hookPlanFunctions();
    setInterval(updateStudentBadgesAndTimer, 1000);

    const checkFb = setInterval(() => {
      if (window.firebase && firebase.apps && firebase.apps.length) {
        clearInterval(checkFb);
        firebase.auth().onAuthStateChanged(user => {
          currentUser = user;
          isAdminUser = Boolean(user && user.email && user.email.toLowerCase() === ADMIN_EMAIL);
          if (user) {
            studentUntilMs = loadLocalStudentCache();
            attachFirestoreListeners(user);
            if (isAdminUser) setTimeout(renderStudentAdminCard, 900);
          } else {
            studentUntilMs = 0;
          }
          updateStudentBadgesAndTimer();
        });
      }
    }, 400);
   // setTimeout(() => clearInterval(checkFb), 12000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
