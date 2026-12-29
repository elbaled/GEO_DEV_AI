/* ============================================================================
   GeoDev Master Subscription, 7-Day Trial & Clean Reset Core (V2.2)
   - مصدر الحقيقة الوحيد لحالة الحساب: ADMIN / PRO / STUDENT / TRIAL (7 أيام) / FREE
   - يصفر جميع الحسابات القديمة المسجلة قبل 29 ديسمبر 2026 (حتى PRO القديم)
   - يمنح الحسابات الجديدة فقط من 29 ديسمبر 2026 فترة تجربة 7 أيام بكل أدوات PRO
   - يضمن عمل باقة STUDENT (أكواد STU-) بفتح كل أدوات PRO + شارة STUDENT بدون عداد
   - يمنع الرعشة: مؤقت واحد فقط + تحديث DOM فقط عند تغيّر القيمة الفعلية
   - يضيف زر «تصفير جميع الحسابات القديمة» داخل لوحة الأدمن لتصفير Firestore فعلياً
   ============================================================================ */
(function () {
  "use strict";
  if (window.GeoDevPlanCoreV2Init) return;
  window.GeoDevPlanCoreV2Init = true;

  const ADMIN_EMAIL = "eng.ahmedsamir.gis@gmail.com";
  const DAY_MS = 24 * 60 * 60 * 1000;
  const TRIAL_DAYS = 7;
  const TRIAL_MS = TRIAL_DAYS * DAY_MS;

  // نقطة التصفير وبداية التجربة الجديدة: 29 ديسمبر 2026 الساعة 00:00 بتوقيت مصر
  const RESET_EPOCH_MS = new Date("2026-12-29T00:00:00+02:00").getTime();

  const LOCAL_STATUS_KEY = "gd_unified_plan_cache_v2";
  const STUDENT_CACHE_KEY = "gd_student_status_v1";

  let currentUser = null;
  let currentUserDoc = null;
  let resetNoticeShown = false;

  function getDb() {
    try {
      if (window.firebase && typeof firebase.firestore === "function") {
        return firebase.firestore();
      }
    } catch (_) {}
    return null;
  }

  function parseMs(val) {
    if (!val) return 0;
    if (typeof val === "number") return val < 1e12 ? val * 1000 : val;
    if (typeof val.toMillis === "function") return val.toMillis();
    if (val.seconds) return val.seconds * 1000;
    const t = Date.parse(String(val));
    return isNaN(t) ? 0 : t;
  }

  function formatCountdown(ms) {
    const s = Math.max(0, (ms / 1000) | 0);
    const d = (s / 86400) | 0;
    const h = ((s % 86400) / 3600) | 0;
    const m = ((s % 3600) / 60) | 0;
    return d > 0 ? `${d}d ${h}h ${m}m` : h > 0 ? `${h}h ${m}m ${s % 60}s` : `${m}m ${s % 60}s`;
  }

  function injectBadgeStyles() {
    if (document.getElementById("gdPlanCoreBadgeStyles")) return;
    const st = document.createElement("style");
    st.id = "gdPlanCoreBadgeStyles";
    st.textContent = `
      .plan-b.student {
        background: linear-gradient(135deg, #0284c7, #2563eb) !important;
        color: #ffffff !important;
        border: 1px solid #38bdf8 !important;
        box-shadow: 0 2px 8px rgba(56, 189, 248, 0.35);
      }
      #planBadge, #dPlan, #pfPlan {
        white-space: nowrap;
        display: inline-block;
        min-width: 72px;
        text-align: center;
      }
      #gdCd, #dCd, #pfCd {
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
      }
    `;
    document.head.appendChild(st);
  }

  function saveLocalCache(email, stateObj) {
    try {
      if (!email) return;
      const all = JSON.parse(localStorage.getItem(LOCAL_STATUS_KEY) || "{}");
      all[email.toLowerCase()] = { ...stateObj, savedAt: Date.now() };
      localStorage.setItem(LOCAL_STATUS_KEY, JSON.stringify(all));
    } catch (_) {}
  }

  function clearLegacyLocalCaches() {
    try {
      const marker = "gd_clean_reset_done_2026_12_29";
      if (localStorage.getItem(marker) === "1") return;
      localStorage.removeItem("gd_tools_trials_v2");
      localStorage.removeItem("gd_guest_mode_active_v1");
      localStorage.setItem(marker, "1");
    } catch (_) {}
  }

  function getAuthCreationMs() {
    try {
      const fbUser = currentUser || (window.firebase && firebase.auth ? firebase.auth().currentUser : null);
      if (fbUser && fbUser.metadata && fbUser.metadata.creationTime) {
        return parseMs(fbUser.metadata.creationTime);
      }
    } catch (_) {}
    return 0;
  }

  /**
   * الدالة المرجعية الموحدة لحالة أي حساب (الواجهة + الأدوات + لوحة الأدمن)
   */
  window.getGDAccountState = function (userDoc, now = Date.now()) {
    const d = userDoc || currentUserDoc || {};
    const email = String(d.email || (currentUser && currentUser.email) || sessionStorage.getItem("gd_email") || "").toLowerCase();
    const role = String(d.role || sessionStorage.getItem("gd_role") || "").toLowerCase();

    // 1) الأدمن الرئيسي فقط
    if (role === "admin" || email === ADMIN_EMAIL) {
      return {
        plan: "ADMIN",
        label: "ADMIN",
        canUsePro: true,
        until: Infinity,
        remainingMs: 1e12,
        badgeClass: "admin",
        reason: "admin"
      };
    }

    const planStr = String(d.plan || d.tier || "").toLowerCase();
    const grantedAfterReset = parseMs(d.reActivatedAt || d.updatedAt || d.studentActivatedAt || d.proActivatedAt);
    const isReActivatedAfterReset =
      Number(d.resetEpoch || 0) >= RESET_EPOCH_MS || grantedAfterReset >= RESET_EPOCH_MS;

    // 2) باقة STUDENT — تفتح كل أدوات PRO طوال مدة الكود
    const stuFnUntil = typeof window.getGDStudentUntil === "function" ? Number(window.getGDStudentUntil() || 0) : 0;
    let stuCacheUntil = 0;
    try {
      const sc = JSON.parse(localStorage.getItem(STUDENT_CACHE_KEY) || "{}");
      stuCacheUntil = Number(sc[email] || 0);
    } catch (_) {}

    const stuUntil = Math.max(
      parseMs(d.studentUntil || d.student_until),
      planStr === "student" ? parseMs(d.proUntil || d.pro_until || d.expiresAt) : 0,
      stuFnUntil,
      stuCacheUntil
    );

    if ((d.isStudent === true || planStr === "student" || stuCacheUntil > now || stuFnUntil > now) && stuUntil > now) {
      return {
        plan: "STUDENT",
        label: "STUDENT",
        canUsePro: true,
        until: stuUntil,
        remainingMs: stuUntil - now,
        badgeClass: "student",
        reason: "student_active"
      };
    }

    // 3) باقة PRO (يجب أن تكون مفعلة/مجددة بعد التصفير)
    const proUntil = parseMs(d.proUntil || d.pro_until || d.expiresAt);
    if (planStr !== "student" && isReActivatedAfterReset && proUntil > now) {
      return {
        plan: "PRO",
        label: "PRO",
        canUsePro: true,
        until: proUntil,
        remainingMs: proUntil - now,
        badgeClass: "pro",
        reason: "pro_active"
      };
    }

    // 4) الفترة التجريبية (7 أيام فقط للحسابات الجديدة المسجلة بدايةً من 29 ديسمبر 2026)
    const authCreated = getAuthCreationMs();
    const docCreated = parseMs(d.created || d.createdAt || d.registeredAt);
    let created = 0;
    if (docCreated > 0 && authCreated > 0) created = Math.min(docCreated, authCreated);
    else created = docCreated || authCreated;

    if (created >= RESET_EPOCH_MS) {
      const trialEnd = created + TRIAL_MS;
      if (trialEnd > now) {
        return {
          plan: "TRIAL",
          label: "TRIAL (7 أيام)",
          canUsePro: true,
          until: trialEnd,
          remainingMs: trialEnd - now,
          badgeClass: "trial",
          reason: "new_trial_7d"
        };
      }
      return {
        plan: "FREE",
        label: "انتهت التجربة",
        canUsePro: false,
        until: 0,
        remainingMs: 0,
        badgeClass: "free",
        reason: "trial_expired"
      };
    }

    // 5) أي حساب قديم قبل 29 ديسمبر 2026 ولم يُجدَّد بعد التصفير = منتهي الاشتراك
    return {
      plan: "FREE",
      label: "منتهي الاشتراك",
      canUsePro: false,
      until: 0,
      remainingMs: 0,
      badgeClass: "free",
      reason: "reset_expired"
    };
  };

  function getActiveSnapshot() {
    if (currentUserDoc) return currentUserDoc;
    try {
      if (typeof window.me === "function") {
        const m = window.me();
        if (m) return m;
      }
    } catch (_) {}
    return {
      email: (currentUser && currentUser.email) || sessionStorage.getItem("gd_email") || "",
      role: sessionStorage.getItem("gd_role") || "user"
    };
  }

  // توحيد الدوال العامة: STUDENT يعامل كـ PRO في كل الفحوصات، والاسم الظاهر فقط STUDENT
  function bindUnifiedGlobals() {
    window.GD_RESET_EPOCH_MS = RESET_EPOCH_MS;
    window.GD_TRIAL_DAYS = TRIAL_DAYS;

    window.proLeft = function () {
      const st = window.getGDAccountState(getActiveSnapshot());
      return st.canUsePro ? st.remainingMs : 0;
    };

    window.isPro = function () {
      return window.getGDAccountState(getActiveSnapshot()).canUsePro;
    };

    window.isGDStudentActive = function () {
      return window.getGDAccountState(getActiveSnapshot()).plan === "STUDENT";
    };

    // منع ظهور نافذة القفل (showPro) نهائياً لحساب STUDENT أو PRO أو TRIAL الساري
    if (typeof window.showPro === "function" && !window.showPro._gdWrapped) {
      const origShowPro = window.showPro;
      const wrappedShowPro = function (mode) {
        const st = window.getGDAccountState(getActiveSnapshot());
        if (st.canUsePro && (mode === "lock" || !mode)) {
          return;
        }
        return origShowPro.apply(this, arguments);
      };
      wrappedShowPro._gdWrapped = true;
      window.showPro = wrappedShowPro;
    }

    // تغليف window.me() ليعيد STUDENT بنفس خصائص PRO بالضبط
    const origMe = typeof window.me === "function" ? window.me : null;
    if (origMe && !origMe._gdPlanCoreWrapped) {
      const wrappedMe = function () {
        const res = origMe.apply(this, arguments);
        if (!res) return res;
        const st = window.getGDAccountState(currentUserDoc || res);
        if (st.plan === "STUDENT" && st.until > Date.now()) {
          return {
            ...res,
            plan: "pro",
            tier: "pro",
            isStudent: true,
            isPro: true,
            pro: true,
            proUntil: st.until,
            pro_until: st.until,
            expiresAt: st.until,
            studentUntil: st.until,
            student_until: st.until
          };
        }
        return res;
      };
      wrappedMe._gdPlanCoreWrapped = true;
      window.me = wrappedMe;
    }

    try {
      const st = window.getGDAccountState(getActiveSnapshot());
      if (st.plan === "STUDENT") {
        sessionStorage.setItem("gd_plan", "pro");
      }
    } catch (_) {}
  }

  // تحديث الشارات العلوية وإخفاء العداد عند STUDENT (بدون رعشة)
  function syncUnifiedBadges() {
    if (!window.showPro?._gdWrapped || String(window.proLeft).indexOf("getGDAccountState") === -1) {
      bindUnifiedGlobals();
    }

    const st = window.getGDAccountState(getActiveSnapshot());
    const cdText = st.plan === "ADMIN" ? "∞" : (st.remainingMs > 0 ? formatCountdown(st.remainingMs) : "0");
    const targetCls = "plan-b " + st.badgeClass;

    ["planBadge", "dPlan", "pfPlan"].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      if (el.textContent !== st.label) el.textContent = st.label;
      if (el.className !== targetCls) el.className = targetCls;
    });

    ["gdCd", "dCd", "pfCd"].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      if (st.plan === "STUDENT") {
        if (el.style.display !== "none") el.style.display = "none";
        if (el.textContent !== "") el.textContent = "";
        return;
      }
      if (el.textContent !== cdText) el.textContent = cdText;
      const targetColor = st.canUsePro ? "" : "#ef4444";
      if (el.style.color !== targetColor) el.style.color = targetColor;
      if (st.canUsePro && st.plan !== "ADMIN" && el.style.display === "none") {
        el.style.display = "";
      }
    });

    const pfEnd = document.getElementById("pfEnd");
    if (pfEnd) {
      let msg = "";
      if (st.plan === "ADMIN") msg = "حساب الإدارة الرئيسي (صلاحية كاملة)";
      else if (st.plan === "PRO") msg = "اشتراك PRO فعّال حتى: " + new Date(st.until).toLocaleString("ar-EG");
      else if (st.plan === "STUDENT") msg = "اشتراك STUDENT فعّال (بكل أدوات PRO) حتى: " + new Date(st.until).toLocaleString("ar-EG");
      else if (st.plan === "TRIAL") msg = "تجربة مجانية (7 أيام بكل أدوات PRO) تنتهي في: " + new Date(st.until).toLocaleString("ar-EG");
      else msg = "انتهت فترة الاشتراك — يرجى تجديد الباقة أو إدخال كود تفعيل.";
      if (pfEnd.textContent !== msg) pfEnd.textContent = msg;
    }
  }

  // رسالة واحدة في الجلسة للحسابات المنتهية بعد التصفير
  function showExpiredNoticeIfNeeded() {
    if (resetNoticeShown || !currentUser) return;
    const st = window.getGDAccountState(getActiveSnapshot());
    if (st.plan === "FREE") {
      resetNoticeShown = true;
      setTimeout(() => {
        if (typeof window.showPro === "function") {
          window.showPro("lock");
        }
      }, 1600);
    }
  }

  // زر داخل لوحة الأدمن لتصفير جميع الحسابات القديمة في Firestore فعلياً بضغطة واحدة
  function injectAdminHardResetButton() {
    const email = String((currentUser && currentUser.email) || sessionStorage.getItem("gd_email") || "").toLowerCase();
    if (email !== ADMIN_EMAIL) return;

    const adminPanel = document.getElementById("adminPanel") || document.getElementById("s-admin");
    if (!adminPanel || document.getElementById("gdMasterResetBox")) return;

    const box = document.createElement("div");
    box.id = "gdMasterResetBox";
    box.style.cssText = `
      direction: rtl; text-align: right;
      background: rgba(220, 38, 38, 0.08);
      border: 2px solid #dc2626;
      border-radius: 14px; padding: 14px; margin: 12px 0;
    `;
    box.innerHTML = `
      <h4 style="margin:0 0 6px;color:#ef4444;font-size:15px;">إعادة ضبط وتصفير جميع الاشتراكات القديمة (نظام 7 أيام)</h4>
      <p style="margin:0 0 10px;font-size:12px;line-height:1.6;">
        الضغط هنا يصفر جميع الحسابات المسجلة قبل <b>29 ديسمبر 2026</b> في قاعدة بيانات Firestore (حتى حسابات PRO السابقة) لتصبح <b>منتهية الاشتراك</b>، مع الإبقاء على حساب الأدمن فقط. الحسابات الجديدة من النهارده تاخد <b>7 أيام تجربة مجانية</b> بكل أدوات PRO.
      </p>
      <button type="button" id="gdRunMasterResetBtn"
        style="width:100%;padding:11px;border-radius:10px;border:0;background:#dc2626;color:#fff;font-weight:900;font-size:13.5px;cursor:pointer;font-family:inherit;">
        تصفير جميع الحسابات القديمة الآن (Firestore)
      </button>
      <div id="gdMasterResetStatus" style="margin-top:8px;font-size:12px;font-weight:800;text-align:center;"></div>
    `;
    adminPanel.prepend(box);

    document.getElementById("gdRunMasterResetBtn").onclick = async function () {
      const ok = confirm("تأكيد نهائي: سيتم تصفير جميع حسابات PRO و STUDENT و TRIAL القديمة المسجلة قبل 29 ديسمبر 2026 لتصبح منتهية الاشتراك. متابعة؟");
      if (!ok) return;

      const db = getDb();
      const statusEl = document.getElementById("gdMasterResetStatus");
      if (!db) {
        statusEl.textContent = "قاعدة البيانات غير متصلة حالياً.";
        return;
      }

      this.disabled = true;
      this.textContent = "جاري التصفير...";
      statusEl.textContent = "جاري قراءة الحسابات من Firestore...";

      try {
        const snap = await db.collection("users").get();
        let updated = 0;
        let skipped = 0;
        let batch = db.batch();
        let ops = 0;

        for (const doc of snap.docs) {
          const data = doc.data() || {};
          const em = String(data.email || "").toLowerCase();
          if (em === ADMIN_EMAIL) {
            skipped++;
            continue;
          }
          const created = parseMs(data.created || data.createdAt || data.registeredAt);
          if (created >= RESET_EPOCH_MS || Number(data.resetEpoch || 0) >= RESET_EPOCH_MS) {
            skipped++;
            continue;
          }

          batch.set(doc.ref, {
            plan: "free",
            tier: "free",
            isPro: false,
            pro: false,
            proUntil: 0,
            pro_until: 0,
            expiresAt: 0,
            isStudent: false,
            studentUntil: 0,
            student_until: 0,
            trialEnd: 0,
            trial_end: 0,
            trial_days: 0,
            resetEpoch: RESET_EPOCH_MS,
            resetAt: Date.now(),
            updatedAt: Date.now()
          }, { merge: true });

          updated++;
          ops++;
          if (ops >= 400) {
            await batch.commit();
            batch = db.batch();
            ops = 0;
          }
        }
        if (ops > 0) await batch.commit();

        localStorage.removeItem(STUDENT_CACHE_KEY);
        statusEl.style.color = "#22c55e";
        statusEl.textContent = `تم تصفير ${updated} حساب قديم بنجاح (وتخطي ${skipped} حساب جديد/أدمن).`;
      } catch (err) {
        statusEl.style.color = "#ef4444";
        statusEl.textContent = "حدث خطأ: " + err.message;
      } finally {
        this.disabled = false;
        this.textContent = "تصفير جميع الحسابات القديمة الآن (Firestore)";
      }
    };
  }

  function watchCurrentUserDoc(user) {
    const db = getDb();
    if (!db || !user) return;
    db.collection("users").doc(user.uid).onSnapshot(snap => {
      currentUserDoc = snap.exists ? { id: snap.id, uid: snap.id, email: user.email || "", ...snap.data() } : {
        uid: user.uid,
        email: user.email || "",
        created: getAuthCreationMs()
      };
      const st = window.getGDAccountState(currentUserDoc);
      saveLocalCache(user.email, st);
      syncUnifiedBadges();
      showExpiredNoticeIfNeeded();
    }, () => {});
  }

  window.GDSyncUnifiedBadges = syncUnifiedBadges;

  function init() {
    clearLegacyLocalCaches();
    injectBadgeStyles();
    bindUnifiedGlobals();
    syncUnifiedBadges();

    if (window._gdCoreBadgeTimer) clearInterval(window._gdCoreBadgeTimer);
    window._gdCoreBadgeTimer = setInterval(syncUnifiedBadges, 2000);

    setTimeout(bindUnifiedGlobals, 1800);
    setTimeout(bindUnifiedGlobals, 3500);

    const checkFb = setInterval(() => {
      if (window.firebase && firebase.apps && firebase.apps.length) {
        clearInterval(checkFb);
        firebase.auth().onAuthStateChanged(user => {
          currentUser = user;
          resetNoticeShown = false;
          if (user) {
            watchCurrentUserDoc(user);
            setTimeout(injectAdminHardResetButton, 800);
          } else {
            currentUserDoc = null;
            syncUnifiedBadges();
          }
        });
      }
    }, 400);
    setTimeout(() => clearInterval(checkFb), 12000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
