/* ============================================================================
   GeoDev Unified Admin Tools Control, 48h PRO Trial & 5-Free Satellite Previews (V2.0)
   - يدمج جميع أدوات المساحة والإكسيل والهندسة داخل بوكس التحكم العلوي الموحد (#gdCtl)
   - خيارات موحدة بدون PLUS: (مجاني / PRO / مقفول) مع زر «حفظ ونشر لجميع المستخدمين»
   - يضع شارة PRO على الكروت والمحطات عند ضبطها على PRO
   - تجربة مجانية لمدة يومين (48 ساعة) فقط لحسابات PRO + قفل الحسابات الأقدم من 23 نوفمبر
   - معاينة القمر الصناعي في لوحة الكاد: 5 مرات مجانية فقط لغير مشتركي PRO
   ============================================================================ */
(function () {
  "use strict";
  if (window.GeoDevAdminToolsCtrlV20Init) return;
  window.GeoDevAdminToolsCtrlV20Init = true;

  const ADMIN_EMAIL = "eng.ahmedsamir.gis@gmail.com";
  const STORAGE_KEY = "gd_ctl";
  const TRIAL_LOCAL_KEY = "gd_tools_trials_v2";
  const SAT_USES_KEY = "gd_sat_preview_uses_v1";
  const TUTORIAL_SEEN_PREFIX = "gd_excel_tut_v1_seen_";
  const TUTORIAL_VIDEO_ID = "JrYV7iNl66I";
  const TUTORIAL_VIDEO_URL = "https://youtu.be/JrYV7iNl66I?si=w-bQyCGmFcvzyjpf";

  const CUTOFF_NOV_23_MS = new Date("2026-11-23T00:00:00+02:00").getTime();
  const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000; // يومين (48 ساعة) فقط
  const MAX_FREE_SAT_PREVIEWS = 5;

  // تعريف جميع الأدوات الحديثة والمساحية التي تُضاف إلى لوحة التحكم العلوية الموحدة
  const unifiedExtraGroups = [
    {
      groupName: "محطة إكسيل المساحة والـ GIS المتقدمة",
      items: [
        { id: "t:ai_survey_excel", name: "محطة إكسيل المساحة الذكية (Survey & GIS Excel)", defaultState: "pro", selector: "#gdAiExcelStudio" },
        { id: "t:excel_sat_preview", name: "معاينة القمر الصناعي في لوحة الكاد (5 مرات مجانية)", defaultState: "free", selector: "#gdSatPreviewToggleBtn" },
        { id: "t:excel_surfaces_vol", name: "حساب كميات الحفر والردم بين سطحين (NGL + Design)", defaultState: "pro", selector: "#gdVtSurfacesPane" },
        { id: "t:excel_batch_takeoff", name: "حصر المساحات المغلقة وتجميع الأطوال دفعة واحدة", defaultState: "pro", selector: "#gdVtTakeoffPane" },
        { id: "t:pipe_trench_calc", name: "حاسبة أعمال الصرف والحفر (قاع الحفر وظهر الماسورة)", defaultState: "pro", selector: "#gdPipeCalcCard" }
      ]
    },
    {
      groupName: "أدوات المساحة والهندسة الإضافية",
      items: [
        { id: "t:heron_area", name: "المساحات ورسم المثلثات (هيرون)", defaultState: "pro", cardMatch: "هيرون" },
        { id: "t:arch_autocad_ai", name: "الأوتوكاد المعماري الذكي (AI)", defaultState: "pro", cardMatch: "الأوتوكاد المعماري" },
        { id: "t:croquis_subdiv", name: "لوحة الكروكي والفرز الشرعي", defaultState: "pro", cardMatch: "الكروكي والفرز" },
        { id: "t:inheritance_split", name: "تقسيم الأنصبة والمسطحات", defaultState: "pro", cardMatch: "تقسيم الأنصبة" },
        { id: "t:stakeout_marks", name: "كشف علامات الملكية والتوقيع", defaultState: "pro", cardMatch: "علامات الملكية" },
        { id: "t:building_boq", name: "كميات مواد البناء والتسعير", defaultState: "pro", cardMatch: "مواد البناء" },
        { id: "t:project_expenses", name: "حسابات ومصاريف المشاريع", defaultState: "pro", cardMatch: "حسابات ومصاريف" }
      ]
    },
    {
      groupName: "أدوات البرمجة والأتمتة",
      items: [
        { id: "t:code_lisp_studio", name: "استوديو ومكتبة الليسبات والأكواد (.LSP / .PY)", defaultState: "pro", selector: "#gdCodeStudioCard, #gdLispLibraryBox" }
      ]
    }
  ];

  const allExtraItems = unifiedExtraGroups.flatMap(g => g.items);

  let ctlMap = {};
  let userTrialsMap = {};
  let userTier = "free";
  let currentUid = null;
  let currentUserName = "";
  let currentUserEmail = "";
  let userCreatedAtMs = 0;

  function getDb() {
    try {
      if (window.firebase && typeof firebase.firestore === "function") {
        return firebase.firestore();
      }
    } catch (_) {}
    return null;
  }

  function loadCtlMap() {
    try {
      ctlMap = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") || {};
    } catch (_) {
      ctlMap = {};
    }
    try {
      userTrialsMap = JSON.parse(localStorage.getItem(TRIAL_LOCAL_KEY) || "{}") || {};
    } catch (_) {
      userTrialsMap = {};
    }
  }

  function getItemState(item) {
    return ctlMap[item.id] || item.defaultState || "pro";
  }

  function resolveUserDisplayName(user, docData = {}) {
    const fromDoc = docData.name || docData.fullName || docData.displayName || "";
    const fromAuth = (user && user.displayName) || "";
    const fromSession = sessionStorage.getItem("gd_name") || "";
    const fromEmail = user && user.email ? user.email.split("@")[0] : "";
    const chosen = String(fromDoc || fromAuth || fromSession || fromEmail || "مهندسنا العزيز").trim();
    return chosen === "ضيف" && fromEmail ? fromEmail : chosen;
  }

  function parseTimestampMs(val) {
    if (!val) return 0;
    if (typeof val === "number") return val;
    if (typeof val.toMillis === "function") return val.toMillis();
    if (val.seconds) return val.seconds * 1000;
    const parsed = Date.parse(String(val));
    return isNaN(parsed) ? 0 : parsed;
  }

  function isLegacyBeforeNov23() {
    return userCreatedAtMs > 0 && userCreatedAtMs < CUTOFF_NOV_23_MS;
  }

  function checkPlatformProStatus() {
    try {
      if (userTier === "admin" || userTier === "pro") return true;
      if (sessionStorage.getItem("gd_role") === "admin") return true;
      if (typeof window.isPro === "function" && window.isPro()) return true;
      if (typeof window.me === "function") {
        const m = window.me();
        if (m && Number(m.proUntil || 0) > Date.now()) return true;
      }
      const em = (currentUserEmail || sessionStorage.getItem("gd_email") || "").toLowerCase();
      if (em) {
        const list = JSON.parse(localStorage.getItem("gd_users") || "[]");
        const found = list.find(u => String(u.email || "").toLowerCase() === em);
        if (found && Number(found.proUntil || 0) > Date.now()) return true;
      }
    } catch (_) {}
    return false;
  }

  /* ============================================================================
     1. دمج جميع الأدوات الجديدة في بوكس التحكم العلوي (#gdCtl) وحذف البوكس السفلي
     ============================================================================ */
  function injectUnifiedControlsIntoTopBox() {
    // حذف أي صندوق سفلي مكرر (PLUS / بلس)
    const oldBottomBox = document.getElementById("gdAdminAddedToolsBox");
    if (oldBottomBox) oldBottomBox.remove();

    const gdCtl = document.getElementById("gdCtl");
    if (!gdCtl) return;

    const saveBtn = gdCtl.querySelector("button[onclick*='saveCtl']");
    if (!saveBtn) return;

    // إزالة أي خيارات PLUS قديمة إن وجدت
    gdCtl.querySelectorAll("option[value='plus']").forEach(opt => opt.remove());

    unifiedExtraGroups.forEach((group, gIdx) => {
      const markerId = `gdUnifiedExtraGroup_${gIdx}`;
      if (document.getElementById(markerId)) return;

      const wrapper = document.createElement("div");
      wrapper.id = markerId;
      wrapper.style.marginTop = "10px";

      wrapper.innerHTML =
        `<b>${group.groupName}</b>` +
        group.items
          .map(item => {
            const cur = getItemState(item);
            return `
              <div class="ctl-row">
                <label>${item.name}</label>
                <select data-ctl="${item.id}">
                  <option value="free" ${cur === "free" ? "selected" : ""}>مجاني</option>
                  <option value="pro" ${cur === "pro" ? "selected" : ""}>PRO</option>
                  <option value="off" ${cur === "off" ? "selected" : ""}>مقفول</option>
                </select>
              </div>
            `;
          })
          .join("");

      saveBtn.insertAdjacentElement("beforebegin", wrapper);
    });
  }

  // ربط دالة الحفظ العلوية saveCtl لتشمل جميع الأدوات المدمجة حديثاً وتنشرها لجميع المستخدمين
  function hookUnifiedSaveCtl() {
    if (window._gdUnifiedSaveCtlHooked) return;
    if (typeof window.saveCtl === "function") {
      window._gdUnifiedSaveCtlHooked = true;
      const origSaveCtl = window.saveCtl;
      window.saveCtl = async function () {
        await origSaveCtl.apply(this, arguments);
        const updated = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") || {};
        document.querySelectorAll("#gdCtl [data-ctl]").forEach(sel => {
          updated[sel.dataset.ctl] = sel.value;
        });
        ctlMap = updated;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(ctlMap));
        enforceAllToolsAndBadges(true);
        try {
          if (typeof window.geoApi === "function") {
            await window.geoApi("/admin/config", { method: "POST", body: { cfg: ctlMap } });
          }
        } catch (_) {}
      };
    }
  }

  /* ============================================================================
     2. فترة التجربة (يومين فقط = 48 ساعة) + شارات PRO على الكروت والأدوات
     ============================================================================ */
  function getOrStartToolTrial(toolId) {
    if (isLegacyBeforeNov23()) {
      return { active: false, remainingText: "" };
    }

    const now = Date.now();
    let startedAt = Number(userTrialsMap[toolId] || 0);

    if (!startedAt) {
      startedAt = userCreatedAtMs >= CUTOFF_NOV_23_MS ? userCreatedAtMs : now;
      userTrialsMap[toolId] = startedAt;
      localStorage.setItem(TRIAL_LOCAL_KEY, JSON.stringify(userTrialsMap));

      if (currentUid) {
        const db = getDb();
        if (db) {
          db.collection("users")
            .doc(currentUid)
            .collection("tool_trials")
            .doc(toolId.replace(":", "_"))
            .set({ startedAt, expiresAt: startedAt + TWO_DAYS_MS }, { merge: true })
            .catch(() => {});
        }
      }
    }

    const remainingMs = startedAt + TWO_DAYS_MS - now;
    if (remainingMs <= 0) {
      return { active: false, remainingText: "" };
    }

    const remDays = Math.floor(remainingMs / (24 * 60 * 60 * 1000));
    const remHours = Math.floor((remainingMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
    const remainingText =
      remDays > 0 ? `متبقي ${remDays} يوم و ${remHours} ساعة` : `متبقي ${Math.max(1, remHours)} ساعة`;

    return { active: true, remainingText };
  }

  function applyProBadgeToElement(el, state) {
    if (!el) return;
    el.style.position = "relative";
    const oldBadge = el.querySelector(".gd-unified-pro-badge");

    if (state === "pro") {
      if (!oldBadge) {
        const badge = document.createElement("span");
        badge.className = "pro-b gd-unified-pro-badge";
        badge.textContent = "PRO";
        el.prepend(badge);
      }
    } else if (oldBadge) {
      oldBadge.remove();
    }
  }

  function enforceAllToolsAndBadges(forceRefresh = false) {
    injectUnifiedControlsIntoTopBox();
    injectRewatchTutorialButton();
    updateSatelliteButtonCounter();

    const isAdmin = userTier === "admin" || sessionStorage.getItem("gd_role") === "admin";
    const hasPro = checkPlatformProStatus();
    const displayName = currentUserName || resolveUserDisplayName(null);

    allExtraItems.forEach(item => {
      const state = getItemState(item);

      // 1. مطابقة كروت قسم المساحة بالاسم لوضع شارة PRO أو الإخفاء أو القفل
      if (item.cardMatch) {
        const cards = Array.from(document.querySelectorAll("#surveyGrid .dash-card, #s-survey .dash-card"));
        cards.forEach(card => {
          if (!(card.textContent || "").includes(item.cardMatch)) return;

          if (state === "off" && !isAdmin) {
            card.style.display = "none";
            return;
          }
          card.style.display = "";
          applyProBadgeToElement(card, state);

          if (state === "pro" && !hasPro && !isAdmin && !card.dataset.gdProIntercepted) {
            card.dataset.gdProIntercepted = "1";
            card.addEventListener(
              "click",
              e => {
                if (getItemState(item) === "pro" && !checkPlatformProStatus()) {
                  e.preventDefault();
                  e.stopImmediatePropagation();
                  if (typeof window.showPro === "function") window.showPro("lock");
                }
              },
              true
            );
          }
        });
      }

      // 2. مطابقة المحطات والأقسام المحددة بالـ selector
      if (item.selector && item.id !== "t:excel_sat_preview") {
        const targets = document.querySelectorAll(item.selector);
        targets.forEach(el => {
          const lockId = `gdToolLockOverlay_${item.id.replace(":", "_")}`;
          const trialBannerId = `gdToolTrialBanner_${item.id.replace(":", "_")}`;
          const existingOverlay = el.querySelector(`#${lockId}`);
          const existingBanner = el.querySelector(`#${trialBannerId}`);

          if (state === "off" && !isAdmin) {
            el.style.display = "none";
            return;
          }

          el.style.display = "";
          applyProBadgeToElement(el, state);

          if (!currentUid || state === "free" || hasPro || isAdmin) {
            if (existingOverlay) existingOverlay.remove();
            if (existingBanner) existingBanner.remove();
            return;
          }

          const trial = getOrStartToolTrial(item.id);
          const sig = `${state}_${trial.active ? "2d" : "locked"}_${displayName}`;
          if (!forceRefresh && el.dataset.gdAppliedSig === sig) return;
          el.dataset.gdAppliedSig = sig;

          if (trial.active) {
            if (existingOverlay) existingOverlay.remove();
            let banner = existingBanner;
            if (!banner) {
              banner = document.createElement("div");
              banner.id = trialBannerId;
              banner.style.cssText = `
                direction: rtl; text-align: right;
                background: linear-gradient(135deg, rgba(224, 159, 36, 0.18), rgba(180, 83, 9, 0.25));
                border: 1.5px solid #e09f24; border-radius: 12px;
                padding: 10px 14px; margin-bottom: 12px;
                display: flex; align-items: center; justify-content: space-between;
                flex-wrap: wrap; gap: 8px; color: #fef3c7; font-size: 13px;
              `;
              el.prepend(banner);
            }
            banner.innerHTML = `
              <div>
                <strong style="color:#fbbf24;">أهلاً ${displayName} — معاك يومين تجربة مجانية (${trial.remainingText})</strong>
                <div style="font-size:11.5px;color:#e7e5e4;margin-top:2px;">
                  بعد انتهاء اليومين تتطلب الأداة الاشتراك في <b>باقة PRO</b>.
                </div>
              </div>
              <a href="https://wa.me/201015912371?text=${encodeURIComponent("مرحباً م. أحمد، أنا " + displayName + " (" + currentUserEmail + ") وأريد الاشتراك في باقة PRO على منصة GeoDev")}"
                 target="_blank" rel="noopener noreferrer"
                 style="padding:7px 13px;border-radius:9px;background:#e09f24;color:#141210;font-weight:900;font-size:12px;text-decoration:none;">
                ترقية إلى PRO
              </a>
            `;
          } else {
            if (existingBanner) existingBanner.remove();
            el.style.position = "relative";
            el.style.minHeight = "250px";
            if (existingOverlay) existingOverlay.remove();

            const overlay = document.createElement("div");
            overlay.id = lockId;
            overlay.style.cssText = `
              position: absolute; inset: 0; z-index: 50;
              background: rgba(15, 14, 12, 0.95); backdrop-filter: blur(7px);
              border-radius: inherit; border: 2px solid #e09f24;
              display: flex; flex-direction: column;
              align-items: center; justify-content: center; text-align: center;
              padding: 20px 16px; color: #f5f5f4;
            `;
            overlay.innerHTML = `
              <div style="display:inline-block;background:rgba(224,159,36,0.16);border:1.5px solid #e09f24;color:#fbbf24;font-size:12px;font-weight:900;padding:4px 14px;border-radius:999px;margin-bottom:8px;">
                الحساب: ${displayName}
              </div>
              <div style="font-size:13px;font-weight:900;color:#f87171;margin-bottom:5px;">
                انتهت الفترة التجريبية (يومين) لحسابك
              </div>
              <h4 style="margin:0 0 8px;font-size:16.5px;font-weight:900;color:#fbbf24;">
                أداة «${item.name}» متاحة لمشتركي PRO
              </h4>
              <p style="margin:0 0 14px;font-size:12.5px;color:#d6d3d1;max-width:380px;line-height:1.7;">
                مرحباً <b>${displayName}</b>، يرجى تفعيل اشتراكك في <b>باقة PRO</b> للاستمرار في استخدام هذه الأداة:
              </p>
              <div style="display:flex;flex-wrap:wrap;gap:9px;justify-content:center;">
                <a href="https://wa.me/201015912371?text=${encodeURIComponent("مرحباً م. أحمد، أنا " + displayName + " (" + currentUserEmail + ") وأريد تفعيل اشتراك PRO على منصة GeoDev")}"
                   target="_blank" rel="noopener noreferrer"
                   style="padding:10px 20px;border-radius:11px;background:linear-gradient(135deg,#e09f24,#b45309);color:#141210;font-weight:900;font-size:13px;text-decoration:none;">
                  تفعيل PRO عبر واتساب
                </a>
                <button type="button" onclick="if(typeof showPro==='function')showPro('lock');"
                  style="padding:10px 15px;border-radius:11px;border:1.5px solid #e09f24;background:#292524;color:#fbbf24;font-weight:900;font-size:12.5px;cursor:pointer;font-family:inherit;">
                  إدخال كود تفعيل
                </button>
              </div>
            `;
            el.appendChild(overlay);
          }
        });
      }
    });
  }

  /* ============================================================================
     3. قيد معاينة القمر الصناعي في لوحة الكاد: 5 مرات مجانية فقط + تحكم الأدمن
     ============================================================================ */
  function getSatUsesCount() {
    const key = `${SAT_USES_KEY}_${currentUid || "guest"}`;
    return parseInt(localStorage.getItem(key) || "0", 10) || 0;
  }

  function incrementSatUsesCount() {
    const key = `${SAT_USES_KEY}_${currentUid || "guest"}`;
    const next = getSatUsesCount() + 1;
    localStorage.setItem(key, String(next));

    if (currentUid) {
      const db = getDb();
      if (db) {
        db.collection("users")
          .doc(currentUid)
          .set({ satPreviewUsesV1: next }, { merge: true })
          .catch(() => {});
      }
    }
    return next;
  }

  function updateSatelliteButtonCounter() {
    const satBtn = document.getElementById("gdSatPreviewToggleBtn");
    if (!satBtn) return;

    const satItem = allExtraItems.find(x => x.id === "t:excel_sat_preview");
    const state = satItem ? getItemState(satItem) : "free";
    const isAdmin = userTier === "admin" || sessionStorage.getItem("gd_role") === "admin";
    const hasPro = checkPlatformProStatus();

    if (state === "off" && !isAdmin) {
      satBtn.style.display = "none";
      return;
    }
    satBtn.style.display = "";

    // إذا كان في وضع القمر الصناعي حالياً، لا نغيّر نص "العودة لمعاينة الكاد"
    if ((satBtn.textContent || "").includes("العودة")) return;

    if (isAdmin || hasPro) {
      satBtn.textContent = "معاينة القمر الصناعي";
      return;
    }

    if (state === "pro") {
      satBtn.textContent = "معاينة القمر الصناعي (PRO)";
      return;
    }

    const used = getSatUsesCount();
    const rem = Math.max(0, MAX_FREE_SAT_PREVIEWS - used);
    satBtn.textContent = `معاينة القمر الصناعي (${rem}/${MAX_FREE_SAT_PREVIEWS} مجانية)`;
  }

  function installSatellitePreviewGate() {
    document.addEventListener(
      "click",
      e => {
        const satBtn = e.target.closest("#gdSatPreviewToggleBtn");
        if (!satBtn) return;

        // إذا كان المستخدم يضغط للعودة من القمر الصناعي إلى الكاد، نسمح له فوراً
        if ((satBtn.textContent || "").includes("العودة")) {
          setTimeout(updateSatelliteButtonCounter, 100);
          return;
        }

        const isAdmin = userTier === "admin" || sessionStorage.getItem("gd_role") === "admin";
        const hasPro = checkPlatformProStatus();
        if (isAdmin || hasPro) return;

        const satItem = allExtraItems.find(x => x.id === "t:excel_sat_preview");
        const state = satItem ? getItemState(satItem) : "free";

        if (state === "off") {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (typeof toast === "function") toast("معاينة القمر الصناعي مقفولة حالياً من الإدارة", "warn");
          return;
        }

        if (state === "pro") {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (typeof window.showPro === "function") window.showPro("lock");
          return;
        }

        const used = getSatUsesCount();
        if (used >= MAX_FREE_SAT_PREVIEWS) {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (typeof toast === "function") {
            toast("انتهت الـ 5 معاينات المجانية للقمر الصناعي — اشترك في PRO للمعاينة غير المحدودة", "warn");
          }
          if (typeof window.showPro === "function") window.showPro("lock");
          return;
        }

        const newUsed = incrementSatUsesCount();
        const rem = Math.max(0, MAX_FREE_SAT_PREVIEWS - newUsed);
        if (typeof toast === "function") {
          toast(`تم استخدام معاينة القمر الصناعي (${newUsed} من ${MAX_FREE_SAT_PREVIEWS}) — متبقي ${rem} مرات مجانية`, "info");
        }
        setTimeout(updateSatelliteButtonCounter, 150);
      },
      true
    );
  }

  /* ============================================================================
     4. نافذة فيديو شرح استخدام الأداة
     ============================================================================ */
  function getTutorialStorageKey() {
    return TUTORIAL_SEEN_PREFIX + (currentUid || "guest");
  }

  function hasSeenTutorial() {
    try {
      return localStorage.getItem(getTutorialStorageKey()) === "1";
    } catch (_) {
      return false;
    }
  }

  function markTutorialSeen() {
    try {
      localStorage.setItem(getTutorialStorageKey(), "1");
    } catch (_) {}
    if (currentUid) {
      const db = getDb();
      if (db) {
        db.collection("users")
          .doc(currentUid)
          .set({ excelTutorialSeenV1: true, excelTutorialSeenAt: Date.now() }, { merge: true })
          .catch(() => {});
      }
    }
  }

  function openToolTutorialModal(forceShow = false) {
    if (!forceShow && hasSeenTutorial()) return;
    if (document.getElementById("gdToolTutorialGateModal")) return;

    const studioEl = document.getElementById("gdAiExcelStudio");
    if (!studioEl && !forceShow) return;

    const overlay = document.createElement("div");
    overlay.id = "gdToolTutorialGateModal";
    overlay.style.cssText = `
      position: fixed; inset: 0; z-index: 999999;
      background: rgba(10, 9, 8, 0.90); backdrop-filter: blur(7px);
      display: flex; align-items: center; justify-content: center;
      padding: 14px; direction: rtl; font-family: inherit;
    `;

    overlay.innerHTML = `
      <div style="width:100%;max-width:560px;background:linear-gradient(165deg,#1c1917,#141210);border:2px solid #e09f24;border-radius:18px;padding:18px;color:#f5f5f4;box-shadow:0 25px 65px rgba(0,0,0,0.85);">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding-bottom:10px;border-bottom:1px solid #3f3a36;margin-bottom:12px;">
          <div>
            <span style="display:inline-block;background:rgba(224,159,36,0.18);border:1px solid #e09f24;color:#fbbf24;font-size:11px;font-weight:900;padding:2px 9px;border-radius:999px;margin-bottom:4px;">
              دليل التشغيل السريع
            </span>
            <h3 style="margin:0;font-size:17.5px;font-weight:900;color:#fbbf24;">
              شاهد فيديو كيفية استخدام الأداة
            </h3>
          </div>
          <button type="button" id="gdCloseTutorialTopX" title="إلغاء"
            style="width:34px;height:34px;border-radius:9px;border:1px solid #44403c;background:#292524;color:#d6d3d1;font-size:16px;font-weight:900;cursor:pointer;">
            ✕
          </button>
        </div>

        <p style="margin:0 0 12px;font-size:13px;color:#d6d3d1;line-height:1.65;">
          قبل البدء في استخدام <b>محطة إكسيل المساحة الذكية</b>، شاهد هذا الشرح العملي السريع لكيفية رفع الملفات وتصنيف الأكواد والتصدير إلى Civil 3D و AutoCAD، أو اضغط <b>إلغاء</b> للدخول مباشرة:
        </p>

        <div style="position:relative;width:100%;padding-top:56.25%;border-radius:12px;overflow:hidden;border:1.5px solid #38bdf8;background:#000;margin-bottom:14px;">
          <iframe
            src="https://www.youtube.com/embed/${TUTORIAL_VIDEO_ID}?rel=0&modestbranding=1"
            title="شاهد فيديو كيفية استخدام الأداة"
            style="position:absolute;top:0;left:0;width:100%;height:100%;border:0;"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowfullscreen>
          </iframe>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:9px;justify-content:space-between;align-items:center;">
          <a href="${TUTORIAL_VIDEO_URL}" target="_blank" rel="noopener noreferrer"
             style="flex:1;min-width:170px;padding:11px 14px;border-radius:11px;background:linear-gradient(135deg,#e09f24,#b45309);color:#141210;font-size:13.5px;font-weight:900;text-align:center;text-decoration:none;">
            ▶ فتح الفيديو على YouTube
          </a>
          <button type="button" id="gdCancelTutorialBtn"
            style="flex:1;min-width:140px;padding:11px 14px;border-radius:11px;border:1.5px solid #57534e;background:#292524;color:#f5f5f4;font-size:13.5px;font-weight:900;cursor:pointer;font-family:inherit;">
            إلغاء / متابعة للأداة
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    const closeAndDismiss = () => {
      markTutorialSeen();
      overlay.remove();
    };
    document.getElementById("gdCancelTutorialBtn").onclick = closeAndDismiss;
    document.getElementById("gdCloseTutorialTopX").onclick = closeAndDismiss;
  }

  function injectRewatchTutorialButton() {
    const headerActions = document.querySelector("#gdAiExcelStudio .gd-ex-header-actions");
    if (!headerActions || document.getElementById("gdRewatchTutorialBtn")) return;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "gdRewatchTutorialBtn";
    btn.className = "gd-theme-bulb-btn";
    btn.style.borderColor = "#38bdf8";
    btn.style.color = "#38bdf8";
    btn.textContent = "▶ شرح الأداة";
    btn.onclick = () => openToolTutorialModal(true);
    headerActions.prepend(btn);
  }

  /* ============================================================================
     5. اكتشاف حالة المستخدم ومزامنة الإعدادات من الخادم
     ============================================================================ */
  async function syncRemoteConfig() {
    try {
      const r = await fetch((window.GEO_API || "") + "/config");
      if (r.ok) {
        const j = await r.json();
        if (j && j.cfg) {
          ctlMap = Object.assign({}, ctlMap, j.cfg);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(ctlMap));
        }
      }
    } catch (_) {}
    enforceAllToolsAndBadges(true);
  }

  async function detectCurrentUserTier(user) {
    currentUid = user ? user.uid : null;
    currentUserEmail = (user && user.email) || sessionStorage.getItem("gd_email") || "";

    if (!user) {
      userTier = "free";
      userCreatedAtMs = 0;
      currentUserName = "";
      enforceAllToolsAndBadges(true);
      setTimeout(() => openToolTutorialModal(false), 600);
      return;
    }

    const authCreationMs =
      user.metadata && user.metadata.creationTime ? parseTimestampMs(user.metadata.creationTime) : 0;
    userCreatedAtMs = authCreationMs;
    currentUserName = resolveUserDisplayName(user);

    const db = getDb();
    if (db) {
      try {
        const snap = await db.collection("users").doc(user.uid).get();
        const data = snap.exists ? snap.data() : {};
        currentUserName = resolveUserDisplayName(user, data);

        const docCreatedMs = parseTimestampMs(data.created || data.createdAt || data.registeredAt);
        if (docCreatedMs > 0) {
          userCreatedAtMs = userCreatedAtMs > 0 ? Math.min(userCreatedAtMs, docCreatedMs) : docCreatedMs;
        }

        if (data.excelTutorialSeenV1 === true) {
          localStorage.setItem(getTutorialStorageKey(), "1");
        }

        if (typeof data.satPreviewUsesV1 === "number") {
          const localUses = getSatUsesCount();
          localStorage.setItem(`${SAT_USES_KEY}_${user.uid}`, String(Math.max(localUses, data.satPreviewUsesV1)));
        }

        if (user.email && user.email.toLowerCase() === ADMIN_EMAIL) {
          userTier = "admin";
        } else {
          const plan = String(data.plan || data.tier || data.subscription || "").toLowerCase();
          const proUntil = parseTimestampMs(data.pro_until || data.proUntil);
          const now = Date.now();

          if ((plan.includes("pro") || plan.includes("plus") || data.isPro === true) && (!proUntil || proUntil > now)) {
            userTier = "pro";
          } else {
            userTier = "free";
          }
        }
      } catch (_) {
        userTier = user.email && user.email.toLowerCase() === ADMIN_EMAIL ? "admin" : "free";
      }
    } else {
      userTier = user.email && user.email.toLowerCase() === ADMIN_EMAIL ? "admin" : "free";
    }

    if (userTier !== "admin" && checkPlatformProStatus()) {
      userTier = "pro";
    }

    enforceAllToolsAndBadges(true);
    setTimeout(() => openToolTutorialModal(false), 650);
  }

  function init() {
    loadCtlMap();
    installSatellitePreviewGate();
    hookUnifiedSaveCtl();

    const obs = new MutationObserver(() => {
      hookUnifiedSaveCtl();
      enforceAllToolsAndBadges(false);
    });
    if (document.body) {
      obs.observe(document.body, { childList: true, subtree: true });
    }

    setTimeout(() => {
      syncRemoteConfig();
      enforceAllToolsAndBadges(true);
    }, 600);

    const checkFb = setInterval(() => {
      if (window.firebase && firebase.apps && firebase.apps.length) {
        clearInterval(checkFb);
        firebase.auth().onAuthStateChanged(user => {
          detectCurrentUserTier(user);
        });
      }
    }, 500);
    setTimeout(() => clearInterval(checkFb), 12000);

    let syncAttempts = 0;
    const proSyncTimer = setInterval(() => {
      syncAttempts++;
      if (currentUid && userTier === "free" && checkPlatformProStatus()) {
        userTier = "pro";
        enforceAllToolsAndBadges(true);
      }
      if (syncAttempts >= 15) clearInterval(proSyncTimer);
    }, 1000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
