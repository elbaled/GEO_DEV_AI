/* ============================================================================
   GeoDev Admin Tools, Unified Control Box, 48h PRO Trial & 5-Free Satellite Gate (V1.7)
   - مبني على النسخة المستقرة V1.6 بدون أي MutationObserver ثقيل لضمان عمل الأكاديمية والمنصة بكفاءة
   - يدمج جميع الأدوات داخل بوكس «التحكم في الأدوات والأقسام» العلوي الموحد (#gdCtl)
   - خيارات موحدة بدون PLUS: (مجاني / PRO / مقفول) مع زر «حفظ ونشر لجميع المستخدمين»
   - يضع شارة PRO على الكروت والمحطات عند ضبطها على PRO
   - فترة تجربة الـ PRO يومين (48 ساعة) فقط + قفل الحسابات الأقدم من 23 نوفمبر 2026
   - معاينة القمر الصناعي في لوحة الكاد: 5 مرات مجانية فقط لغير مشتركي PRO
   ============================================================================ */
(function () {
  "use strict";
  if (window.GeoDevAdminToolsCtrlV16Init) return;
  window.GeoDevAdminToolsCtrlV16Init = true;

  const ADMIN_EMAIL = "eng.ahmedsamir.gis@gmail.com";
  const STORAGE_KEY = "gd_ctl";
  const LEGACY_STORAGE_KEY = "gd_custom_tools_permissions_v2";
  const TRIAL_LOCAL_KEY = "gd_tools_trials_v2";
  const SAT_USES_KEY = "gd_sat_preview_uses_v1";
  const TUTORIAL_SEEN_PREFIX = "gd_excel_tut_v1_seen_";
  const TUTORIAL_VIDEO_ID = "JrYV7iNl66I";
  const TUTORIAL_VIDEO_URL = "https://youtu.be/JrYV7iNl66I?si=w-bQyCGmFcvzyjpf";

  const CUTOFF_NOV_23_MS = new Date("2026-11-23T00:00:00+02:00").getTime();
  const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000; // يومين (48 ساعة) فقط
  const MAX_FREE_SAT_PREVIEWS = 5;

  const managedTools = [
    {
      id: "ai_survey_excel",
      name: "محطة إكسيل المساحة الذكية (AI Survey & GIS Excel)",
      category: "محطة إكسيل المساحة والـ GIS المتقدمة",
      selector: "#gdAiExcelStudio",
      defaultTier: "pro"
    },
    {
      id: "excel_sat_preview",
      name: "معاينة القمر الصناعي في لوحة الكاد (5 مرات مجانية)",
      category: "محطة إكسيل المساحة والـ GIS المتقدمة",
      selector: "#gdSatPreviewToggleBtn",
      defaultTier: "free"
    },
    {
      id: "excel_surfaces_vol",
      name: "حساب كميات الحفر والردم بين سطحين (NGL + Design)",
      category: "محطة إكسيل المساحة والـ GIS المتقدمة",
      selector: "#gdVtSurfacesPane",
      defaultTier: "pro"
    },
    {
      id: "excel_batch_takeoff",
      name: "حصر المساحات المغلقة وتجميع الأطوال دفعة واحدة",
      category: "محطة إكسيل المساحة والـ GIS المتقدمة",
      selector: "#gdVtTakeoffPane",
      defaultTier: "pro"
    },
    {
      id: "pipe_trench_calc",
      name: "حاسبة أعمال الصرف والحفر (قاع الحفر وظهر الماسورة)",
      category: "محطة إكسيل المساحة والـ GIS المتقدمة",
      selector: "#gdPipeCalcCard",
      defaultTier: "pro"
    },
    {
      id: "heron_area",
      name: "المساحات ورسم المثلثات (هيرون)",
      category: "أدوات المساحة والهندسة الإضافية",
      cardMatch: "هيرون",
      defaultTier: "pro"
    },
    {
      id: "arch_autocad_ai",
      name: "الأوتوكاد المعماري الذكي (AI)",
      category: "أدوات المساحة والهندسة الإضافية",
      selector: "[data-tool='arch-cad'], #archCadCard",
      cardMatch: "الأوتوكاد المعماري",
      defaultTier: "pro"
    },
    {
      id: "croquis_subdiv",
      name: "لوحة الكروكي والفرز الشرعي",
      category: "أدوات المساحة والهندسة الإضافية",
      cardMatch: "الكروكي والفرز",
      defaultTier: "pro"
    },
    {
      id: "inheritance_split",
      name: "تقسيم الأنصبة والمسطحات",
      category: "أدوات المساحة والهندسة الإضافية",
      cardMatch: "تقسيم الأنصبة",
      defaultTier: "pro"
    },
    {
      id: "stakeout_marks",
      name: "كشف علامات الملكية والتوقيع",
      category: "أدوات المساحة والهندسة الإضافية",
      cardMatch: "علامات الملكية",
      defaultTier: "pro"
    },
    {
      id: "building_boq",
      name: "كميات مواد البناء والتسعير",
      category: "أدوات المساحة والهندسة الإضافية",
      cardMatch: "مواد البناء",
      defaultTier: "pro"
    },
    {
      id: "project_expenses",
      name: "حسابات ومصاريف المشاريع",
      category: "أدوات المساحة والهندسة الإضافية",
      cardMatch: "حسابات ومصاريف",
      defaultTier: "pro"
    },
    {
      id: "code_lisp_studio",
      name: "استوديو ومكتبة الليسبات والأكواد (.LSP / .PY)",
      category: "أدوات البرمجة والأتمتة",
      selector: "#gdCodeStudioCard, #gdLispLibraryBox",
      defaultTier: "pro"
    },
    {
      id: "cert_qr_system",
      name: "استخراج الشهادات المعتمدة والتحقق بالـ QR Code",
      category: "الأكاديمية والشهادات",
      selector: "[data-generate-cert]",
      defaultTier: "free"
    }
  ];

  let permissionsMap = {};
  let userTrialsMap = {};
  let userTier = "free";
  let currentUid = null;
  let currentUserName = "";
  let currentUserEmail = "";
  let userCreatedAtMs = 0;
  let debounceTimer = null;

  function getDb() {
    try {
      if (window.firebase && typeof firebase.firestore === "function") {
        return firebase.firestore();
      }
    } catch (_) {}
    return null;
  }

  function normalizeState(val, fallback) {
    if (!val) return fallback;
    if (val === "plus") return "pro";
    if (val === "locked") return "off";
    return val;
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
     نافذة فيديو شرح استخدام الأداة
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
        db.collection("users").doc(currentUid).set(
          { excelTutorialSeenV1: true, excelTutorialSeenAt: Date.now() },
          { merge: true }
        ).catch(() => {});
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
     معاينة القمر الصناعي في لوحة الكاد: 5 مرات مجانية فقط لغير مشتركي PRO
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
        db.collection("users").doc(currentUid).set({ satPreviewUsesV1: next }, { merge: true }).catch(() => {});
      }
    }
    return next;
  }

  function updateSatelliteButtonCounter() {
    const satBtn = document.getElementById("gdSatPreviewToggleBtn");
    if (!satBtn) return;

    const state = permissionsMap["excel_sat_preview"] || "free";
    const isAdmin = userTier === "admin" || sessionStorage.getItem("gd_role") === "admin";
    const hasPro = checkPlatformProStatus();

    if (state === "off" && !isAdmin) {
      satBtn.style.display = "none";
      return;
    }
    satBtn.style.display = "";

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

  /* ============================================================================
     إدارة الصلاحيات وفترة التجربة (يومين = 48 ساعة)
     ============================================================================ */
  function loadLocalData() {
    try {
      const unified = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") || {};
      const legacy = JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY) || "{}") || {};
      managedTools.forEach(t => {
        const raw = unified["t:" + t.id] || legacy[t.id] || t.defaultTier;
        permissionsMap[t.id] = normalizeState(raw, t.defaultTier);
      });
    } catch (_) {
      managedTools.forEach(t => {
        permissionsMap[t.id] = t.defaultTier;
      });
    }

    try {
      userTrialsMap = JSON.parse(localStorage.getItem(TRIAL_LOCAL_KEY) || "{}");
    } catch (_) {
      userTrialsMap = {};
    }
  }

  async function syncTrialsFromCloud(uid) {
    if (!uid) return;
    const db = getDb();
    if (!db) return;

    try {
      const snap = await db.collection("users").doc(uid).collection("tool_trials").get();
      if (!snap.empty) {
        snap.docs.forEach(doc => {
          const d = doc.data();
          if (d && d.startedAt) {
            const started = Number(d.startedAt);
            const localStart = Number(userTrialsMap[doc.id] || 0);
            userTrialsMap[doc.id] = localStart ? Math.min(localStart, started) : started;
          }
        });
        localStorage.setItem(TRIAL_LOCAL_KEY, JSON.stringify(userTrialsMap));
      }
    } catch (_) {}
  }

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
          db.collection("users").doc(currentUid).collection("tool_trials").doc(toolId).set(
            { startedAt, expiresAt: startedAt + TWO_DAYS_MS },
            { merge: true }
          ).catch(() => {});
        }
      }
    }

    const remainingMs = (startedAt + TWO_DAYS_MS) - now;
    if (remainingMs <= 0) {
      return { active: false, remainingText: "" };
    }

    const remDays = Math.floor(remainingMs / (24 * 60 * 60 * 1000));
    const remHours = Math.floor((remainingMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
    const remainingText = remDays > 0
      ? `متبقي ${remDays} يوم و ${remHours} ساعة`
      : `متبقي ${Math.max(1, remHours)} ساعة`;

    return { active: true, remainingText };
  }

  async function syncPermissionsFromCloud() {
    loadLocalData();

    // قراءة الإعدادات الموحدة من الخادم (/config)
    try {
      const r = await fetch((window.GEO_API || "") + "/config");
      if (r.ok) {
        const j = await r.json();
        if (j && j.cfg) {
          managedTools.forEach(t => {
            if (j.cfg["t:" + t.id]) {
              permissionsMap[t.id] = normalizeState(j.cfg["t:" + t.id], t.defaultTier);
            }
          });
        }
      }
    } catch (_) {}

    const db = getDb();
    if (db) {
      try {
        const snap = await db.collection("geodev_config").doc("tools_permissions_v2").get();
        if (snap.exists && snap.data()) {
          const cloudData = snap.data();
          managedTools.forEach(t => {
            if (cloudData[t.id] && !permissionsMap[t.id]) {
              permissionsMap[t.id] = normalizeState(cloudData[t.id], t.defaultTier);
            }
          });
        }
      } catch (_) {}
    }

    renderAdminCustomToolsPanel();
    enforceToolPermissions(true);
  }

  /* ============================================================================
     دمج الأدوات داخل بوكس «التحكم في الأدوات والأقسام» العلوي (#gdCtl) بدون PLUS
     ============================================================================ */
  function renderAdminCustomToolsPanel() {
    // إزالة أي صندوق سفلي مكرر إن وجد
    const oldBottomBox = document.getElementById("gdAdminAddedToolsBox");
    if (oldBottomBox) oldBottomBox.remove();

    const gdCtl = document.getElementById("gdCtl");
    if (!gdCtl) return;

    const saveBtn = gdCtl.querySelector("button[onclick*='saveCtl']");
    if (!saveBtn) return;

    // تجميع الأدوات حسب الفئة وإدراجها داخل البوكس العلوي الموحد
    const categories = [...new Set(managedTools.map(t => t.category))];
    categories.forEach((catName, idx) => {
      const blockId = `gdUnifiedCtlCategory_${idx}`;
      if (document.getElementById(blockId)) return;

      const catTools = managedTools.filter(t => t.category === catName);
      const wrap = document.createElement("div");
      wrap.id = blockId;
      wrap.style.marginTop = "10px";

      wrap.innerHTML =
        `<b>${catName}</b>` +
        catTools.map(tool => {
          const cur = permissionsMap[tool.id] || tool.defaultTier;
          return `
            <div class="ctl-row">
              <label>${tool.name}</label>
              <select data-ctl="t:${tool.id}" data-gd-tool-tier-select="${tool.id}">
                <option value="free" ${cur === "free" ? "selected" : ""}>مجاني</option>
                <option value="pro" ${cur === "pro" ? "selected" : ""}>PRO</option>
                <option value="off" ${cur === "off" ? "selected" : ""}>مقفول</option>
              </select>
            </div>
          `;
        }).join("");

      saveBtn.insertAdjacentElement("beforebegin", wrap);
    });

    // ربط زر الحفظ العلوي saveCtl لحفظ هذه الأدوات ونشرها لجميع المستخدمين
    if (!window._gdUnifiedCtlSaveBound && typeof window.saveCtl === "function") {
      window._gdUnifiedCtlSaveBound = true;
      const origSaveCtl = window.saveCtl;
      window.saveCtl = async function () {
        await origSaveCtl.apply(this, arguments);
        const cfgObj = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") || {};
        managedTools.forEach(t => {
          const sel = document.querySelector(`[data-gd-tool-tier-select="${t.id}"]`);
          const val = sel ? sel.value : (permissionsMap[t.id] || t.defaultTier);
          permissionsMap[t.id] = val;
          cfgObj["t:" + t.id] = val;
        });
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cfgObj));
        localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(permissionsMap));
        enforceToolPermissions(true);

        const db = getDb();
        if (db) {
          db.collection("geodev_config").doc("tools_permissions_v2").set(
            { ...permissionsMap, updatedAt: Date.now() },
            { merge: true }
          ).catch(() => {});
        }
      };
    }
  }

  function hasDirectSubscriptionAccess(requiredTier) {
    if (userTier === "admin") return true;
    if (requiredTier === "free") return true;

    if (checkPlatformProStatus()) {
      userTier = "pro";
      return true;
    }

    if (requiredTier === "pro") return userTier === "pro";
    return false;
  }

  function applyProBadge(el, reqTier) {
    if (!el) return;
    el.style.position = "relative";
    const existing = el.querySelector(".gd-unified-pro-badge");
    if (reqTier === "pro") {
      if (!existing) {
        const badge = document.createElement("span");
        badge.className = "pro-b gd-unified-pro-badge";
        badge.textContent = "PRO";
        el.prepend(badge);
      }
    } else if (existing) {
      existing.remove();
    }
  }

  function enforceToolPermissions(forceRefresh = false) {
    injectRewatchTutorialButton();
    updateSatelliteButtonCounter();

    const isAdmin = userTier === "admin" || sessionStorage.getItem("gd_role") === "admin";
    const hasPro = checkPlatformProStatus();
    const displayName = currentUserName || resolveUserDisplayName(null);

    managedTools.forEach(tool => {
      const reqTier = permissionsMap[tool.id] || tool.defaultTier;

      // 1. كروت قسم المساحة المطابقة بالاسم
      if (tool.cardMatch) {
        const cards = Array.from(document.querySelectorAll("#surveyGrid .dash-card, #s-survey .dash-card"));
        cards.forEach(card => {
          if (!(card.textContent || "").includes(tool.cardMatch)) return;

          if (reqTier === "off" && !isAdmin) {
            card.style.display = "none";
            return;
          }
          card.style.display = "";
          applyProBadge(card, reqTier);

          if (reqTier === "pro" && !hasPro && !isAdmin && !card.dataset.gdProCardGate) {
            card.dataset.gdProCardGate = "1";
            card.addEventListener("click", e => {
              if ((permissionsMap[tool.id] || tool.defaultTier) === "pro" && !checkPlatformProStatus()) {
                e.preventDefault();
                e.stopImmediatePropagation();
                if (typeof window.showPro === "function") window.showPro("lock");
              }
            }, true);
          }
        });
      }

      // 2. المحطات والأقسام المحددة بالـ selector
      if (!tool.selector || tool.id === "excel_sat_preview") return;

      const targets = document.querySelectorAll(tool.selector);
      targets.forEach(el => {
        const lockId = `gdToolLockOverlay_${tool.id}`;
        const trialBannerId = `gdToolTrialBanner_${tool.id}`;
        const existingOverlay = el.querySelector(`#${lockId}`);
        const existingBanner = el.querySelector(`#${trialBannerId}`);

        if (reqTier === "off" && !isAdmin) {
          el.style.display = "none";
          return;
        }

        el.style.display = "";
        applyProBadge(el, reqTier);

        if (!currentUid || hasDirectSubscriptionAccess(reqTier)) {
          if (existingOverlay) existingOverlay.remove();
          if (existingBanner) existingBanner.remove();
          return;
        }

        const trial = getOrStartToolTrial(tool.id);
        const stateSig = `${reqTier}_${trial.active ? "trial2d" : "locked"}_${userTier}_${displayName}`;
        if (!forceRefresh && el.dataset.gdAppliedTier === stateSig) return;
        el.dataset.gdAppliedTier = stateSig;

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
                استمتع بكافة المميزات مجاناً الآن — بعد انتهاء اليومين تتطلب الأداة الاشتراك في <b>باقة PRO</b>.
              </div>
            </div>
            <a href="https://wa.me/201015912371?text=${encodeURIComponent("مرحباً م. أحمد، أنا " + displayName + " (" + currentUserEmail + ") وأريد الاشتراك في باقة PRO على منصة GeoDev")}"
               target="_blank" rel="noopener noreferrer"
               style="padding:7px 13px;border-radius:9px;background:#e09f24;color:#141210;font-weight:900;font-size:12px;text-decoration:none;white-space:nowrap;">
              ترقية الحساب الآن
            </a>
          `;
        } else {
          if (existingBanner) existingBanner.remove();
          el.style.position = "relative";
          el.style.minHeight = "270px";

          if (existingOverlay) existingOverlay.remove();

          const overlay = document.createElement("div");
          overlay.id = lockId;
          overlay.style.cssText = `
            position: absolute; inset: 0; z-index: 50;
            background: rgba(15, 14, 12, 0.95); backdrop-filter: blur(7px);
            border-radius: inherit; border: 2px solid #e09f24;
            display: flex; flex-direction: column;
            align-items: center; justify-content: center; text-align: center;
            padding: 22px 16px; color: #f5f5f4;
          `;
          overlay.innerHTML = `
            <div style="display:inline-block;background:rgba(224,159,36,0.16);border:1.5px solid #e09f24;color:#fbbf24;font-size:12px;font-weight:900;padding:4px 14px;border-radius:999px;margin-bottom:10px;">
              الحساب: ${displayName}
            </div>
            <div style="font-size:13px;font-weight:900;color:#f87171;margin-bottom:5px;">
              انتهت الفترة التجريبية المجانية لحسابك
            </div>
            <h4 style="margin:0 0 8px;font-size:17px;font-weight:900;color:#fbbf24;">
              أداة «${tool.name}» متاحة لمشتركي باقة PRO
            </h4>
            <p style="margin:0 0 16px;font-size:13px;color:#d6d3d1;max-width:390px;line-height:1.7;">
              مرحباً <b>${displayName}</b>، للاستمرار في استخدام هذه الأداة وجميع أدوات المكتب الفني والمساحة، يرجى تفعيل اشتراكك في <b>باقة PRO</b> الآن:
            </p>
            <div style="display:flex;flex-wrap:wrap;gap:9px;justify-content:center;">
              <a href="https://wa.me/201015912371?text=${encodeURIComponent("مرحباً م. أحمد، أنا " + displayName + " (" + currentUserEmail + ") وأريد تفعيل اشتراك باقة PRO على منصة GeoDev")}"
                 target="_blank" rel="noopener noreferrer"
                 style="padding:11px 22px;border-radius:11px;background:linear-gradient(135deg,#e09f24,#b45309);color:#141210;font-weight:900;font-size:13.5px;text-decoration:none;">
                تفعيل باقة PRO عبر واتساب
              </a>
              <button type="button" onclick="if(typeof showPro==='function')showPro('lock');"
                style="padding:11px 16px;border-radius:11px;border:1.5px solid #e09f24;background:#292524;color:#fbbf24;font-weight:900;font-size:13px;cursor:pointer;font-family:inherit;">
                إدخال كود تفعيل
              </button>
            </div>
          `;
          el.appendChild(overlay);
        }
      });
    });
  }

  async function detectCurrentUserTier(user) {
    currentUid = user ? user.uid : null;
    currentUserEmail = (user && user.email) || sessionStorage.getItem("gd_email") || "";

    if (!user) {
      userTier = "free";
      userCreatedAtMs = 0;
      currentUserName = "";
      enforceToolPermissions(true);
      setTimeout(() => openToolTutorialModal(false), 600);
      return;
    }

    const authCreationMs = user.metadata && user.metadata.creationTime
      ? parseTimestampMs(user.metadata.creationTime)
      : 0;

    userCreatedAtMs = authCreationMs;
    currentUserName = resolveUserDisplayName(user);

    await syncTrialsFromCloud(user.uid);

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

    enforceToolPermissions(true);
    setTimeout(() => openToolTutorialModal(false), 650);
  }

  function bindEvents() {
    document.addEventListener("change", e => {
      const sel = e.target.closest("[data-gd-tool-tier-select]");
      if (sel) {
        const toolId = sel.dataset.gdToolTierSelect;
        permissionsMap[toolId] = sel.value;
        enforceToolPermissions(true);
      }
    });

    // قيد معاينة القمر الصناعي في لوحة الكاد: 5 مرات مجانية فقط
    document.addEventListener("click", e => {
      const satBtn = e.target.closest("#gdSatPreviewToggleBtn");
      if (satBtn) {
        if ((satBtn.textContent || "").includes("العودة")) {
          setTimeout(updateSatelliteButtonCounter, 100);
          return;
        }

        const isAdmin = userTier === "admin" || sessionStorage.getItem("gd_role") === "admin";
        const hasPro = checkPlatformProStatus();
        if (isAdmin || hasPro) return;

        const state = permissionsMap["excel_sat_preview"] || "free";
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
        return;
      }

      if (e.target.closest("nav button, [data-t]")) {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          renderAdminCustomToolsPanel();
          enforceToolPermissions(true);
          const survSec = document.getElementById("s-survey") || document.getElementById("s-surv");
          if (survSec && survSec.offsetParent !== null) {
            openToolTutorialModal(false);
          }
        }, 300);
      }
    }, true);
  }

  function init() {
    loadLocalData();
    bindEvents();
    setTimeout(() => {
      renderAdminCustomToolsPanel();
      enforceToolPermissions(true);
    }, 550);

    const checkFb = setInterval(() => {
      if (window.firebase && firebase.apps && firebase.apps.length) {
        clearInterval(checkFb);
        syncPermissionsFromCloud();
        firebase.auth().onAuthStateChanged(user => {
          detectCurrentUserTier(user);
          renderAdminCustomToolsPanel();
        });
      }
    }, 500);
    setTimeout(() => clearInterval(checkFb), 12000);

    let syncAttempts = 0;
    const proSyncTimer = setInterval(() => {
      syncAttempts++;
      if (currentUid && userTier === "free" && checkPlatformProStatus()) {
        userTier = "pro";
        enforceToolPermissions(true);
      }
      if (syncAttempts >= 15) clearInterval(proSyncTimer);
    }, 1000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  const _origMe = window.me;
  if (typeof _origMe === "function") {
    window.me = function () {
      const u = _origMe.apply(this, arguments);
      if (u && u.trialEnd && u.created) {
        const maxTwoDays = Number(u.created) + TWO_DAYS_MS;
        if (u.trialEnd > maxTwoDays) u.trialEnd = maxTwoDays;
      }
      return u;
    };
  }
})();
