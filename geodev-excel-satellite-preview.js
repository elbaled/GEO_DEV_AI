/* ============================================================================
   GeoDev Survey & GIS Excel — Satellite & Google Earth Live Map Preview (V1.0)
   - يضيف زر «معاينة القمر الصناعي» داخل شريط معاينة الكاد في محطة إكسيل المساحة
   - يحوّل إحداثيات النقاط (UTM 35N / 36N / 37N / 38N / 39N / Egypt Red-Blue-Purple / WGS84)
     ويوقّعها في موقعها الدقيق على صور الأقمار الصناعية مباشرة داخل المحطة
   - يدعم عرض أرقام النقاط والأكواد والمناسيب + خطوط الربط + التبديل السريع مع لوحة الكاد
   ============================================================================ */
(function () {
  "use strict";
  if (window.GeoDevExcelSatelliteV1Init) return;
  window.GeoDevExcelSatelliteV1Init = true;

  let satMap = null;
  let satLayerGroup = null;
  let isSatMode = false;

  // تعريف أحزمة مصر والسعودية في proj4 إذا لم تكن معرّفة
  function ensureProjections() {
    if (typeof proj4 === "undefined") return;
    const defs = {
      "EPSG:22991": "+proj=tmerc +lat_0=30 +lon_0=35 +k=1 +x_0=300000 +y_0=1100000 +ellps=helmert +towgs84=-130,110,-13,0,0,0,0 +units=m +no_defs",
      "EPSG:22992": "+proj=tmerc +lat_0=30 +lon_0=31 +k=1 +x_0=615000 +y_0=810000 +ellps=helmert +towgs84=-130,110,-13,0,0,0,0 +units=m +no_defs",
      "EPSG:22993": "+proj=tmerc +lat_0=30 +lon_0=27 +k=1 +x_0=700000 +y_0=200000 +ellps=helmert +towgs84=-130,110,-13,0,0,0,0 +units=m +no_defs"
    };
    Object.entries(defs).forEach(([code, def]) => {
      try { proj4.defs(code, def); } catch (_) {}
    });
  }

  function convertToLatLng(eVal, nVal, crsCode) {
    // إذا كانت الإحداثيات جغرافية مباشرة (Lat/Lon)
    if (crsCode === "WGS84" || (Math.abs(eVal) <= 180 && Math.abs(nVal) <= 90)) {
      return { lat: nVal, lng: eVal };
    }

    ensureProjections();

    if (typeof proj4 !== "undefined") {
      try {
        if (crsCode === "ETM_RED") {
          const [lng, lat] = proj4("EPSG:22992", "WGS84", [eVal, nVal]);
          return { lat, lng };
        }
        if (crsCode === "ETM_BLUE") {
          const [lng, lat] = proj4("EPSG:22991", "WGS84", [eVal, nVal]);
          return { lat, lng };
        }
        if (crsCode === "ETM_PURPLE") {
          const [lng, lat] = proj4("EPSG:22993", "WGS84", [eVal, nVal]);
          return { lat, lng };
        }

        const zoneMatch = String(crsCode || "UTM36N").match(/^UTM(\d{2})N$/);
        const zone = zoneMatch ? parseInt(zoneMatch[1], 10) : 36;
        const utmProj = `+proj=utm +zone=${zone} +datum=WGS84 +units=m +no_defs`;
        const [lng, lat] = proj4(utmProj, "WGS84", [eVal, nVal]);
        return { lat, lng };
      } catch (_) {}
    }

    // معادلة احتياطية دقيقة لـ UTM في حال عدم توفر proj4
    const zoneMatch = String(crsCode || "UTM36N").match(/^UTM(\d{2})N$/);
    const zoneNumber = zoneMatch ? parseInt(zoneMatch[1], 10) : 36;
    const a = 6378137.0;
    const e = 0.0818191908426215;
    const e1sq = 0.00673949674227643;
    const k0 = 0.9996;
    const x = eVal - 500000.0;
    const y = nVal;
    const lonOrigin = (zoneNumber - 1) * 6 - 180 + 3;
    const M = y / k0;
    const mu = M / (a * (1 - (e * e) / 4 - (3 * Math.pow(e, 4)) / 64 - (5 * Math.pow(e, 6)) / 256));
    const e1 = (1 - Math.sqrt(1 - e * e)) / (1 + Math.sqrt(1 - e * e));
    const J1 = (3 * e1) / 2 - (27 * Math.pow(e1, 3)) / 32;
    const J2 = (21 * Math.pow(e1, 2)) / 16 - (55 * Math.pow(e1, 4)) / 32;
    const J3 = (151 * Math.pow(e1, 3)) / 96;
    const J4 = (1097 * Math.pow(e1, 4)) / 512;
    const fp = mu + J1 * Math.sin(2 * mu) + J2 * Math.sin(4 * mu) + J3 * Math.sin(6 * mu) + J4 * Math.sin(8 * mu);
    const C1 = e1sq * Math.pow(Math.cos(fp), 2);
    const T1 = Math.pow(Math.tan(fp), 2);
    const R1 = (a * (1 - e * e)) / Math.pow(1 - Math.pow(e * Math.sin(fp), 2), 1.5);
    const N1 = a / Math.sqrt(1 - Math.pow(e * Math.sin(fp), 2));
    const D = x / (N1 * k0);
    const lat = fp - ((N1 * Math.tan(fp)) / R1) * ((D * D) / 2 - ((5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * e1sq) * Math.pow(D, 4)) / 24);
    const lng = (lonOrigin * Math.PI) / 180 + (D - ((1 + 2 * T1 + C1) * Math.pow(D, 3)) / 6) / Math.cos(fp);
    return { lat: (lat * 180) / Math.PI, lng: (lng * 180) / Math.PI };
  }

  // قراءة النقاط الظاهرة حالياً في جدول محطة الإكسيل
  function readTablePointsForSatellite() {
    const table = document.getElementById("gdExcelDataTable");
    if (!table) return [];

    const headers = Array.from(table.querySelectorAll("thead th")).map(th => th.textContent.trim());
    const trs = Array.from(table.querySelectorAll("tbody tr"));

    let idxP = headers.findIndex(h => /^(p|pt|point|id|no|رقم|النقطة)$/i.test(h));
    let idxE = headers.findIndex(h => /^(e|east|easting|x|شرق)$/i.test(h));
    let idxN = headers.findIndex(h => /^(n|north|northing|norht|y|شمال)$/i.test(h));
    let idxZ = headers.findIndex(h => /^(z|elev|elevation|rl|level|منسوب)$/i.test(h));
    let idxC = headers.findIndex(h => /^(code|desc|description|note|كود|وصف)$/i.test(h));

    if (idxP < 0) idxP = 2;
    if (idxE < 0) idxE = 3;
    if (idxN < 0) idxN = 4;
    if (idxZ < 0) idxZ = 5;
    if (idxC < 0) idxC = 6;

    const crsSelect = document.getElementById("gdCrsSelect");
    const crsCode = crsSelect ? crsSelect.value : "UTM36N";
    const result = [];

    trs.forEach((tr, rIdx) => {
      const cells = Array.from(tr.children);
      const getVal = colIndex => {
        const td = cells[colIndex];
        if (!td) return "";
        const inp = td.querySelector("input");
        return inp ? inp.value.trim() : td.textContent.trim();
      };

      const e = parseFloat(getVal(idxE));
      const n = parseFloat(getVal(idxN));
      const z = parseFloat(getVal(idxZ));
      const p = getVal(idxP) || String(rIdx + 1);
      const code = getVal(idxC) || "";

      if (!isNaN(e) && !isNaN(n)) {
        const ll = convertToLatLng(e, n, crsCode);
        if (!isNaN(ll.lat) && !isNaN(ll.lng) && Math.abs(ll.lat) <= 90 && Math.abs(ll.lng) <= 180) {
          result.push({
            P: p,
            E: e,
            N: n,
            Z: isNaN(z) ? 0 : z,
            Code: code,
            lat: ll.lat,
            lng: ll.lng
          });
        }
      }
    });

    return result;
  }

  function getMarkerColorByCode(code) {
    const c = String(code || "").toUpperCase();
    if (/MNH|MH|SAN|SEW/.test(c)) return "#fb923c";
    if (/LP|LIGHT|POLE/.test(c)) return "#facc15";
    if (/TREE|PALM|GRN/.test(c)) return "#22c55e";
    if (/BM|TBM|CP/.test(c)) return "#f43f5e";
    if (/RD|ROAD|CURB/.test(c)) return "#38bdf8";
    return "#fbbf24";
  }

  function renderPointsOnSatelliteMap() {
    const mapDiv = document.getElementById("gdExcelSatelliteMapDiv");
    if (!mapDiv || typeof L === "undefined") return;

    const pts = readTablePointsForSatellite();

    if (!satMap) {
      satMap = L.map("gdExcelSatelliteMapDiv", {
        zoomControl: true,
        attributionControl: false
      }).setView([26.8206, 30.8025], 6);

      // طبقة القمر الصناعي عالية الدقة (Esri World Imagery)
      const esriSat = L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        { maxZoom: 20 }
      );

      // طبقة أسماء المدن والطرق فوق القمر الصناعي (Hybrid)
      const esriLabels = L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
        { maxZoom: 20 }
      );

      // طبقة Google Satellite Hybrid
      const googleHybrid = L.tileLayer(
        "https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}",
        { maxZoom: 21 }
      );

      googleHybrid.addTo(satMap);

      L.control.layers(
        {
          "قمر صناعي Google Earth": googleHybrid,
          "قمر صناعي Esri HD": esriSat
        },
        {
          "أسماء المناطق والطرق": esriLabels
        },
        { position: "topright" }
      ).addTo(satMap);

      satLayerGroup = L.featureGroup().addTo(satMap);
    }

    satLayerGroup.clearLayers();

    if (!pts.length) {
      setTimeout(() => satMap.invalidateSize(), 150);
      return;
    }

    const latLngs = [];

    pts.forEach(pt => {
      const col = getMarkerColorByCode(pt.Code);
      latLngs.push([pt.lat, pt.lng]);

      const marker = L.circleMarker([pt.lat, pt.lng], {
        radius: 6,
        color: "#0f172a",
        weight: 1.5,
        fillColor: col,
        fillOpacity: 0.95
      });

      marker.bindPopup(`
        <div style="direction:rtl;text-align:right;font-family:Cairo,sans-serif;font-size:12px;line-height:1.6;">
          <b style="color:#b45309;">نقطة #${pt.P}</b> ${pt.Code ? `(${pt.Code})` : ""}<br>
          <b>E:</b> ${pt.E.toFixed(3)} | <b>N:</b> ${pt.N.toFixed(3)}<br>
          <b>Z (المنسوب):</b> ${pt.Z.toFixed(3)} م<br>
          <span style="font-size:11px;color:#475569;">Lat: ${pt.lat.toFixed(6)}, Lng: ${pt.lng.toFixed(6)}</span>
        </div>
      `);

      marker.bindTooltip(`${pt.P}${pt.Code ? " [" + pt.Code + "]" : ""}`, {
        permanent: pts.length <= 45,
        direction: "top",
        offset: [0, -5],
        className: "gd-sat-pt-label"
      });

      marker.addTo(satLayerGroup);
    });

    // رسم حدود/مسار النقاط على الطبيعة
    if (latLngs.length >= 2) {
      L.polyline(latLngs, {
        color: "#38bdf8",
        weight: 2,
        dashArray: "5, 5"
      }).addTo(satLayerGroup);
    }

    setTimeout(() => {
      satMap.invalidateSize();
      const bounds = satLayerGroup.getBounds();
      if (bounds.isValid()) {
        satMap.fitBounds(bounds, { padding: [35, 35], maxZoom: 19 });
      }
    }, 180);
  }

  function toggleSatellitePreview() {
    const cadWrapper = document.getElementById("gdCadCanvasWrapper");
    const legendPanel = document.getElementById("gdElevationLegendPanel");
    const stageLayout = document.querySelector(".gd-cad-stage-layout");
    const toggleBtn = document.getElementById("gdSatPreviewToggleBtn");
    if (!cadWrapper || !stageLayout || !toggleBtn) return;

    let satContainer = document.getElementById("gdExcelSatelliteContainer");
    if (!satContainer) {
      satContainer = document.createElement("div");
      satContainer.id = "gdExcelSatelliteContainer";
      satContainer.style.cssText = `
        display: none;
        position: relative;
        flex: 1;
        min-width: 0;
        height: 100%;
        border-radius: 10px;
        overflow: hidden;
        border: 1.5px solid #22c55e;
      `;
      satContainer.innerHTML = `
        <div id="gdExcelSatelliteMapDiv" style="width:100%;height:100%;background:#090d16;"></div>
        <button type="button" id="gdRecenterSatPointsBtn"
          style="position:absolute;bottom:10px;left:10px;z-index:1000;background:rgba(15,23,42,0.92);border:1.5px solid #22c55e;color:#4ade80;padding:6px 11px;border-radius:8px;font-size:11.5px;font-weight:900;cursor:pointer;font-family:inherit;">
          توسيط النقاط على القمر الصناعي
        </button>
      `;
      stageLayout.appendChild(satContainer);

      document.getElementById("gdRecenterSatPointsBtn").onclick = () => renderPointsOnSatelliteMap();
    }

    isSatMode = !isSatMode;

    if (isSatMode) {
      cadWrapper.style.display = "none";
      if (legendPanel) legendPanel.style.display = "none";
      satContainer.style.display = "block";
      toggleBtn.style.background = "linear-gradient(135deg, #22c55e, #15803d)";
      toggleBtn.style.color = "#ffffff";
      toggleBtn.style.borderColor = "#4ade80";
      toggleBtn.textContent = "العودة لمعاينة الكاد (CAD)";
      renderPointsOnSatelliteMap();
    } else {
      satContainer.style.display = "none";
      cadWrapper.style.display = "block";
      if (legendPanel) legendPanel.style.display = "flex";
      toggleBtn.style.background = "";
      toggleBtn.style.color = "#4ade80";
      toggleBtn.style.borderColor = "#22c55e";
      toggleBtn.textContent = "معاينة القمر الصناعي";
    }
  }

  function injectSatelliteButtonIntoCadHeader() {
    const cadHeadControls = document.querySelector("#gdAiExcelStudio .gd-ex-canvas-head > div");
    const crsSelect = document.getElementById("gdCrsSelect");
    if (!cadHeadControls || document.getElementById("gdSatPreviewToggleBtn")) return;

    // إضافة أحزمة مصر (Red / Blue / Purple) إلى قائمة أنظمة الإحداثيات
    if (crsSelect && !crsSelect.querySelector("option[value='ETM_RED']")) {
      crsSelect.insertAdjacentHTML(
        "beforeend",
        `
        <option value="ETM_RED">Egypt Red Belt (حزام مصر الأحمر)</option>
        <option value="ETM_BLUE">Egypt Blue Belt (حزام مصر الأزرق)</option>
        <option value="ETM_PURPLE">Egypt Purple Belt (حزام مصر البنفسجي)</option>
        `
      );
    }

    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "gdSatPreviewToggleBtn";
    btn.className = "gd-ex-btn";
    btn.style.cssText = "padding:4px 10px;font-size:11px;border-color:#22c55e;color:#4ade80;font-weight:900;";
    btn.textContent = "معاينة القمر الصناعي";
    btn.onclick = toggleSatellitePreview;

    cadHeadControls.prepend(btn);

    if (crsSelect) {
      crsSelect.addEventListener("change", () => {
        if (isSatMode) renderPointsOnSatelliteMap();
      });
    }
  }

  function injectTooltipStyles() {
    if (document.getElementById("gdSatTooltipStyles")) return;
    const st = document.createElement("style");
    st.id = "gdSatTooltipStyles";
    st.textContent = `
      .gd-sat-pt-label {
        background: rgba(15, 23, 42, 0.85) !important;
        border: 1px solid #fbbf24 !important;
        color: #fbbf24 !important;
        font-size: 10px !important;
        font-weight: 800 !important;
        padding: 1px 5px !important;
        border-radius: 4px !important;
        box-shadow: none !important;
      }
      .gd-sat-pt-label::before { display: none !important; }
    `;
    document.head.appendChild(st);
  }

  function init() {
    injectTooltipStyles();
    const obs = new MutationObserver(() => injectSatelliteButtonIntoCadHeader());
    if (document.body) obs.observe(document.body, { childList: true, subtree: true });
    setTimeout(injectSatelliteButtonIntoCadHeader, 700);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
