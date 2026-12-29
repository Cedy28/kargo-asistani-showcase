(function () {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";

  /* ---------------- Pure Core Logic (Node-testable) ---------------- */

  function distanceBetween(a, b) {
    return Math.hypot(Number(a.x) - Number(b.x), Number(a.y) - Number(b.y));
  }

  function calculateRouteDistance(stops, order, startDepot) {
    if (!Array.isArray(stops) || !Array.isArray(order) || order.length === 0) return 0;
    let total = 0;
    let prev = startDepot && typeof startDepot.x === "number" ? startDepot : null;
    for (let i = 0; i < order.length; i += 1) {
      const curr = stops[order[i]];
      if (!curr) continue;
      if (prev) total += distanceBetween(prev, curr);
      prev = curr;
    }
    return total;
  }

  function optimizeRoute2Opt(stops, startDepot) {
    if (!Array.isArray(stops) || stops.length <= 1) {
      return stops ? stops.map((_, i) => i) : [];
    }
    const n = stops.length;
    const unvisited = new Set();
    for (let i = 0; i < n; i += 1) unvisited.add(i);

    const route = [];
    let currentPos = startDepot && typeof startDepot.x === "number" ? startDepot : stops[0];
    if (!startDepot) {
      route.push(0);
      unvisited.delete(0);
      currentPos = stops[0];
    }

    while (unvisited.size > 0) {
      let bestIdx = -1;
      let bestDist = Infinity;
      unvisited.forEach((idx) => {
        const d = distanceBetween(currentPos, stops[idx]);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = idx;
        }
      });
      route.push(bestIdx);
      unvisited.delete(bestIdx);
      currentPos = stops[bestIdx];
    }

    let improved = true;
    let guard = 0;
    let bestTotal = calculateRouteDistance(stops, route, startDepot);
    while (improved && guard < 120) {
      improved = false;
      guard += 1;
      for (let i = 0; i < n - 1; i += 1) {
        for (let k = i + 1; k < n; k += 1) {
          const cand = route
            .slice(0, i)
            .concat(route.slice(i, k + 1).reverse(), route.slice(k + 1));
          const candDist = calculateRouteDistance(stops, cand, startDepot);
          if (candDist + 0.01 < bestTotal) {
            for (let m = 0; m < n; m += 1) route[m] = cand[m];
            bestTotal = candDist;
            improved = true;
          }
        }
      }
    }
    return route;
  }

  function titleCaseTr(word) {
    if (!word) return word;
    const lower = word.toLocaleLowerCase("tr-TR");
    return lower.charAt(0).toLocaleUpperCase("tr-TR") + lower.slice(1);
  }

  function normalizeTrMatch(str) {
    return String(str || "")
      .toLocaleLowerCase("tr-TR")
      .replace(/i\u0307/g, "i")
      .replace(/ı/g, "i")
      .trim();
  }

  function cleanTurkishAddressDemo(raw) {
    const fixes = [];
    let text = String(raw || "");
    const hadHtml = /<[^>]*>|on[a-z]+\s*=/i.test(text);
    text = text
      .replace(/<[^>]*>/g, " ")
      .replace(/\bon[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, " ")
      .replace(/\bon[a-z]+\s*=/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (hadHtml) fixes.push("Güvenli olmayan etiketler ayıklandı");

    const gluedBefore = text;
    text = text
      .replace(/([a-zçğıöşü])(Mah\.?|Cad\.?|Sk\.?|Sok\.?|Blv\.?)(?=\b|[.,\s]|$)/gi, (m, prev, abbr) => {
        if (abbr === abbr.toUpperCase() || abbr[0] === abbr[0].toUpperCase() || /\.$/.test(abbr)) {
          return prev + " " + abbr;
        }
        return m;
      })
      .replace(/([.,])([A-Za-zÇĞİÖŞÜçğıöşü0-9])/g, "$1 $2")
      .replace(/(\d)(?=(?:kat|daire|no)\s*:|(?:kat|daire)\d)/gi, "$1 ")
      .replace(/\b(no|kat|daire|d)\s*:\s*(\d+(?:\s*\/\s*[A-Za-zÇĞİÖŞÜçğıöşü0-9]+)?)(?=[a-zçğıöşüA-ZÇĞİÖŞÜ])/gi, "$1:$2 ")
      .replace(/\b(daire|kat|no)(\d+)(?=[a-zçğıöşüA-ZÇĞİÖŞÜ])/gi, "$1:$2 ")
      .replace(/\b(daire|kat)(\d+)\b/gi, "$1:$2")
      .replace(/(\d+)\s*\.\s*sokak\b/gi, "$1. Sokak")
      .replace(/\bno\s*:\s*(\d+[A-Za-zÇĞİÖŞÜçğıöşü]?)\s*kat\s*:\s*(\d+)/gi, "No:$1 Kat:$2")
      .replace(/\bno\s*:\s*(\d+(?:\/\d+|[A-Za-zÇĞİÖŞÜçğıöşü])?)/gi, "No:$1")
      .replace(/\bkat\s*:\s*(\d+)/gi, "Kat:$1")
      .replace(/\bdaire\s*:?\s*(\d+)/gi, "Daire:$1")
      .replace(/\bd\s*:\s*(\d+)/gi, "D:$1")
      .replace(/\s+/g, " ")
      .trim();
    if (text !== gluedBefore) fixes.push("Bitişik sokak/kapı/kat ifadeleri ayrıldı");

    const dupWordRe =
      /([A-Za-zÇĞİÖŞÜçğıöşü]+(?:\s+[A-Za-zÇĞİÖŞÜçğıöşü]+)?)\s+(?:mahallesi|mahalle|mah\.?)\s+([A-Za-zÇĞİÖŞÜçğıöşü]+(?:\s+[A-Za-zÇĞİÖŞÜçğıöşü]+)?)\s+(?:mahallesi|mahalle|mah\.?)(?=\s|[.,;]|$)\.?/gi;
    text = text.replace(dupWordRe, (full, left, right) => {
      if (normalizeTrMatch(left) === normalizeTrMatch(right)) {
        fixes.push("Tekrar eden mahalle ifadesi temizlendi");
        return left.split(/\s+/).map(titleCaseTr).join(" ") + " Mah.";
      }
      return full;
    });

    const dupMarkerRe = /([A-Za-zÇĞİÖŞÜçğıöşü]+)\s+(?:mah\.?|mahalle(?:si)?)\s+(?:mah\.?|mahalle(?:si)?)(?=\s|[.,;]|$)\.?/gi;
    text = text.replace(dupMarkerRe, (_, name) => {
      fixes.push("Tekrar eden Mah. kısaltması temizlendi");
      return titleCaseTr(name) + " Mah.";
    });

    text = text.replace(/\.{2,}/g, ".").replace(/\s+([.,])/g, "$1").replace(/\s+/g, " ").trim();
    if (fixes.length === 0 && text.length > 0) fixes.push("Adres düzenli görünüyor");
    return { cleanAddress: text, fixes };
  }

  function classifyPhoneDemo(raw) {
    const phoneRaw = String(raw || "").trim();
    const extMatch = phoneRaw.match(/(?:dahili|pin|ext|kod)[:\s#-]*(\d{2,6})/i);
    const ext = extMatch ? extMatch[1] : undefined;
    const mainPart = extMatch ? phoneRaw.slice(0, extMatch.index) : phoneRaw;
    const digits = mainPart.replace(/\D/g, "");
    let ten = digits;
    if (digits.startsWith("90") && digits.length === 12) ten = digits.slice(2);
    else if (digits.startsWith("0") && digits.length === 11) ten = digits.slice(1);

    if (ten.startsWith("850") || ten.startsWith("444")) {
      return {
        type: "proxy",
        whatsappEnabled: false,
        ext,
        normalized: ten.length === 10 ? "+90" + ten : (digits ? "+90" + digits : ""),
      };
    }
    if (ten.length === 10 && ten.startsWith("5")) {
      return { type: "mobile", whatsappEnabled: true, ext, normalized: "+90" + ten };
    }
    const isInvalid = digits.length > 0 && digits.length < 10;
    return {
      type: isInvalid ? "invalid" : "landline",
      whatsappEnabled: false,
      ext,
      normalized: digits && !isInvalid ? "+90" + ten : "",
    };
  }

  function normalizeDoorNumberDemo(raw) {
    if (raw === null || raw === undefined) return "";
    const s = String(raw)
      .trim()
      .replace(/^(?:d[ıi]ş\s*kap[ıi]\s*(?:no)?|kap[ıi]\s*no|no)\s*[:.\-]?\s*/iu, "")
      .replace(/[.,;]+$/, "")
      .replace(/\s+/g, " ")
      .trim()
      .toLocaleUpperCase("tr-TR");
    if (!s) return "";
    const numLetter = s.match(/^0*(\d+)\s*(?:[\/\-]\s*)?([A-ZÇĞİÖŞÜ])$/u);
    if (numLetter) return String(Number(numLetter[1])) + numLetter[2];
    const numRange = s.match(/^0*(\d+)\s*-\s*0*(\d+)$/);
    if (numRange) return String(Number(numRange[1])) + "-" + String(Number(numRange[2]));
    const numSlash = s.match(/^0*(\d+)\s*\/\s*0*(\d+)$/);
    if (numSlash) return String(Number(numSlash[1])) + "/" + String(Number(numSlash[2]));
    const pureNum = s.match(/^0*(\d+)$/);
    if (pureNum) return String(Number(pureNum[1]));
    return "";
  }

  function extractExpectedDoorDemo(rawAddr) {
    const cleaned = String(rawAddr || "")
      .replace(/\([^)]*\)/g, " ")
      .replace(
        /(?:^|[\s,;.(])(?:[İIiı]ç\s*kap[ıi]\s*(?:no)?|ic\s*kapi\s*(?:no)?|daire\s*(?:no)?|daire|d|kat|k|zil)\s*[:.]?\s*\d+(?:\s*[\/\-]\s*[a-zçğıöşü0-9]+|\s*[a-zçğıöşü](?=$|[\s,;.()/]))?(?=$|[\s,;.()/])/giu,
        " "
      )
      .replace(/(?:^|[\s,;.(])[a-zçğıöşü0-9]{1,4}\s+blok(?=$|[\s,;.()/])/giu, " ")
      .replace(/\s+/g, " ")
      .trim();
    const outerMatch = cleaned.match(
      /(?:^|[\s,;./])(?:d[ıi]ş\s*kap[ıi]\s*(?:no)?|kap[ıi]\s*no|no)\s*[:.]?\s*(\d+(?:\s*[\/\-]\s*(?:[a-zçğıöşü](?=$|[\s,;.()/])|\d+(?=$|[\s,;.()/]))|\s+[a-zçğıöşü](?=$|[\s,;.()/])|[a-zçğıöşü](?=$|[\s,;.()/]))?)(?=$|[\s,;.()/])/iu
    );
    if (outerMatch && outerMatch[1]) return normalizeDoorNumberDemo(outerMatch[1]);
    return normalizeDoorNumberDemo(cleaned);
  }

  function compareDoorNumbersDemo(expectedRaw, candidateRaw) {
    const exp = extractExpectedDoorDemo(expectedRaw);
    const cand = normalizeDoorNumberDemo(candidateRaw);
    if (!exp) {
      return { verdict: "street_verified", expected: "", candidate: cand, message: "Dış kapı no yok; sokak düzeyinde uyarı." };
    }
    if (!cand) {
      return { verdict: "area_approximate", expected: exp, candidate: "", message: "Adayda kapı no yok; yaklaşık bölge uyarısı." };
    }
    if (exp === cand) {
      return { verdict: "building_verified", expected: exp, candidate: cand, message: "Bina Girişi Doğrulandı (building_verified)" };
    }
    return { verdict: "reject_wrong_building", expected: exp, candidate: cand, message: "Yanlış Bina Reddedildi (reject_wrong_building)" };
  }

  function computeRoiScenario(input) {
    const couriers = Math.max(1, Number(input.couriers) || 1);
    const stopsPerDay = Math.max(1, Number(input.stopsPerDay) || 1);
    const manualSecondsPerStop = Math.max(0, Number(input.manualSecondsPerStop) || 0);
    const dailyKmPerVehicle = Math.max(0, Number(input.dailyKmPerVehicle) || 0);
    const routeReductionPct = Math.max(0, Math.min(50, Number(input.routeReductionPct) || 0));
    const costPerKm = Math.max(0, Number(input.costPerKm) || 0);
    const workDaysPerMonth = Math.max(1, Number(input.workDaysPerMonth) || 26);

    const monthlyHoursSaved = Math.round((couriers * stopsPerDay * manualSecondsPerStop * workDaysPerMonth) / 3600);
    const currentMonthlyKm = Math.round(couriers * dailyKmPerVehicle * workDaysPerMonth);
    const monthlyKmSaved = Math.round(currentMonthlyKm * (routeReductionPct / 100));
    const optimizedMonthlyKm = currentMonthlyKm - monthlyKmSaved;
    const monthlyFuelSavedTry = Math.round(monthlyKmSaved * costPerKm);
    return {
      monthlyHoursSaved,
      monthlyKmSaved,
      monthlyFuelSavedTry,
      yearlyFuelSavedTry: monthlyFuelSavedTry * 12,
      currentMonthlyKm,
      optimizedMonthlyKm,
    };
  }

  const coreApi = {
    calculateRouteDistance,
    optimizeRoute2Opt,
    cleanTurkishAddressDemo,
    classifyPhoneDemo,
    normalizeDoorNumberDemo,
    compareDoorNumbersDemo,
    computeRoiScenario,
  };
  if (typeof globalThis !== "undefined") globalThis.KargoShowcaseCore = coreApi;
  if (typeof window !== "undefined") window.KargoShowcaseCore = coreApi;
  if (typeof document === "undefined" || !document) return;

  /* ---------------- Browser Helpers ---------------- */
  document.documentElement.classList.add("js");
  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia && window.matchMedia("(pointer: fine)").matches;
  const $ = (id) => document.getElementById(id);
  const formatTr = (n) => Number(n || 0).toLocaleString("tr-TR");
  function clearEl(node) { while (node && node.firstChild) node.removeChild(node.firstChild); }
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }
  function svgEl(tag, attrs) {
    const n = document.createElementNS(SVG_NS, tag);
    if (attrs) Object.keys(attrs).forEach((k) => n.setAttribute(k, String(attrs[k])));
    return n;
  }

  let toastTimer = null;
  function showToast(msg) {
    const t = $("global-toast");
    if (!t) return;
    t.textContent = msg;
    t.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
  }

  /* ---------------- Shared State: Hero Real iPhone <-> Cloud Admin ---------------- */
  const appState = {
    filter: "pending",
    search: "",
    offline: false,
    showRouteLine: true,
    sortMode: "code-asc",
    pendingQueue: 0,
    zoom: 1,
    adminFilter: "all",
    selectedId: 1,
    undoTimer: null,
    undoTick: null,
    undoPrev: null,
    undoSec: 6,
    orders: [
      {
        id: 1,
        code: "EK-2",
        name: "Ah*** Yıl***",
        phone: "0532 *** ** 00",
        pkg: "STANDART KOLİ • 1 ADET",
        pkgClass: "standard",
        addr: "İstiklal Caddesi No:**, Beyoğlu, İstanbul",
        match: "Sokak seviyesinde konum bulundu.",
        warn: false,
        pinColor: "#f2a922",
        x: 168,
        y: 118,
        pieces: 1,
        status: "pending",
        reason: "",
      },
      {
        id: 2,
        code: "EK-3",
        name: "Ay*** De***",
        phone: "0532 *** ** 14",
        pkg: "HASSAS GÖNDERİ • 2 ADET",
        pkgClass: "fragile",
        addr: "Örnek Mah. 104. Sokak No:**, Merkez",
        match: "Bina seviyesinde konum doğrulandı.",
        warn: false,
        pinColor: "#f59e0b",
        x: 170,
        y: 162,
        pieces: 2,
        status: "pending",
        reason: "",
      },
      {
        id: 3,
        code: "EK-1",
        name: "Me*** Ka***",
        phone: "0850 *** ** **",
        pkg: "ÇOK PARÇALI • 3 ADET",
        pkgClass: "multi",
        addr: "Kuzey Mah. Atatürk Blv. No:**, Merkez",
        match: "Bina seviyesinde konum doğrulandı.",
        warn: false,
        pinColor: "#007aff",
        x: 250,
        y: 62,
        pieces: 3,
        status: "pending",
        reason: "",
      },
    ],
    courier2: {
      date: "Bugün",
      courier: "Kurye-02",
      delivered: 14,
      notDelivered: 1,
      unreachable: 2,
      issues: [
        { courier: "Kurye-02", code: "3/4", name: "K*** M***", status: "Ulaşılamadı", reason: "Evde yok" },
        { courier: "Kurye-02", code: "3/7", name: "T*** N***", status: "Teslim edilemedi", reason: "Adres bulunamadı" },
      ],
    },
    syncedSnap: null,
  };

  function buildSnap() {
    let delivered = 0;
    let notDelivered = 0;
    let unreachable = 0;
    const issues = [];
    appState.orders.forEach((o) => {
      if (o.status === "delivered") delivered += 1;
      else if (o.status === "not_delivered") {
        notDelivered += 1;
        issues.push({ courier: "Kurye-01", code: o.code, name: o.name, status: "Teslim edilemedi", reason: o.reason || "Belirtilmedi" });
      } else if (o.status === "unreachable") {
        unreachable += 1;
        issues.push({ courier: "Kurye-01", code: o.code, name: o.name, status: "Ulaşılamadı", reason: o.reason || "Evde yok" });
      }
    });
    return { date: "Bugün (Canlı)", courier: "Kurye-01", delivered, notDelivered, unreachable, issues };
  }
  appState.syncedSnap = buildSnap();

  function bumpKpi(node, val) {
    if (!node) return;
    const next = String(val);
    if (node.textContent !== next) {
      node.textContent = next;
      node.classList.remove("kpi-bump");
      void node.offsetWidth;
      node.classList.add("kpi-bump");
    }
  }

  function renderAdmin() {
    const badge = $("admin-sync-badge");
    if (badge) {
      if (appState.offline && appState.pendingQueue > 0) {
        badge.textContent = `Kuyrukta ${appState.pendingQueue} bekliyor`;
        badge.className = "sync-pill is-warn";
      } else if (appState.offline) {
        badge.textContent = "Çevrimdışı Mod";
        badge.className = "sync-pill is-warn";
      } else {
        badge.textContent = "Canlı Senkron";
        badge.className = "sync-pill is-ok";
      }
    }
    const all = [appState.syncedSnap, appState.courier2];
    const list = appState.adminFilter === "all" ? all : all.filter((s) => s.courier === appState.adminFilter);
    bumpKpi($("kpi-shifts"), list.length);
    bumpKpi($("kpi-delivered"), list.reduce((a, s) => a + s.delivered, 0));
    bumpKpi($("kpi-not-delivered"), list.reduce((a, s) => a + s.notDelivered, 0));
    bumpKpi($("kpi-unreachable"), list.reduce((a, s) => a + s.unreachable, 0));

    const sb = $("admin-shifts-body");
    if (sb) {
      clearEl(sb);
      list.forEach((s) => {
        const tr = el("tr");
        [s.date, s.courier, s.delivered, s.notDelivered, s.unreachable].forEach((v) => tr.appendChild(el("td", "", String(v))));
        sb.appendChild(tr);
      });
    }
    const ib = $("admin-issues-body");
    if (ib) {
      clearEl(ib);
      const issues = list.flatMap((s) => s.issues);
      if (issues.length === 0) {
        const tr = el("tr");
        const td = el("td", "", "Takip bekleyen gönderi yok.");
        td.setAttribute("colspan", "5");
        tr.appendChild(td);
        ib.appendChild(tr);
      } else {
        issues.forEach((it) => {
          const tr = el("tr");
          [it.courier, it.code, it.name, it.status, it.reason].forEach((v) => tr.appendChild(el("td", "", String(v))));
          ib.appendChild(tr);
        });
      }
    }
  }

  function renderHeroIphone() {
    const pending = appState.orders.filter((o) => o.status === "pending");
    const warnings = pending.filter((o) => o.warn);
    const unreach = appState.orders.filter((o) => o.status === "unreachable" || o.status === "not_delivered");
    const delivered = appState.orders.filter((o) => o.status === "delivered");
    const pieces = pending.reduce((a, o) => a + o.pieces, 0);

    const setT = (id, v) => { const n = $(id); if (n) n.textContent = v; };
    setT("ka-hero-counts", `${pending.length} bekleyen • ${delivered.length} teslim`);
    setT("ka-sheet-count", String(pending.length));
    setT("ka-sheet-pieces", `Toplam ${pieces} parça`);
    setT("ka-tab-pending", `Bekleyenler (${pending.length})`);
    setT("ka-tab-warning-text", `Kontrol (${warnings.length})`);
    setT("ka-tab-unreach-text", `Teslim Edilemedi (${unreach.length})`);
    setT("ka-verified-text", warnings.length > 0 ? `${warnings.length} adres kontrol bekliyor` : "Tüm aktif adresler doğrulandı");

    document.querySelectorAll("[data-ka-filter]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-ka-filter") === appState.filter);
    });

    const offChip = $("ka-offline-chip");
    const mapArea = $("ka-map-area");
    if (offChip) offChip.hidden = !appState.offline;
    if (mapArea) mapArea.classList.toggle("is-offline", appState.offline);

    // Map SVG route & pins
    const routeLayer = $("ka-route-line-layer");
    const pinsLayer = $("ka-pins-layer");
    if (routeLayer && pinsLayer) {
      clearEl(routeLayer);
      clearEl(pinsLayer);
      if (pending.length > 0 && appState.showRouteLine) {
        const d = pending.map((o, i) => (i === 0 ? "M" : "L") + o.x + " " + o.y).join(" ");
        routeLayer.appendChild(svgEl("path", { d, fill: "none", stroke: "#007aff", "stroke-width": "3.5", "stroke-dasharray": "6 5", "stroke-linecap": "round" }));
      }
      pending.forEach((o) => {
        const g = svgEl("g", { transform: `translate(${o.x} ${o.y})`, style: "cursor:pointer" });
        const isSel = o.id === appState.selectedId;
        if (isSel) {
          g.appendChild(svgEl("circle", { r: "20", fill: o.pinColor, opacity: "0.24" }));
          g.appendChild(svgEl("path", { d: "M-8 10 L0 21 L8 10Z", fill: "#007aff" }));
          g.appendChild(svgEl("circle", { r: "16", fill: "none", stroke: "#007aff", "stroke-width": "2.2" }));
        }
        g.appendChild(svgEl("circle", { r: isSel ? "14.5" : "12.5", fill: o.pinColor, stroke: "#fff", "stroke-width": "2.4" }));
        const txt = svgEl("text", { y: "3.5", "text-anchor": "middle", fill: "#fff", "font-size": "8.2", "font-weight": "800" });
        txt.textContent = o.code;
        g.appendChild(txt);
        g.addEventListener("click", () => selectOrderInPhone(o.id));
        pinsLayer.appendChild(g);
      });
    }

    const sel = pending.find((o) => o.id === appState.selectedId) || pending[0];
    const callout = $("ka-map-callout");
    if (callout) {
      callout.textContent = sel ? `${sel.code} - ${sel.name}` : "Tüm teslimatlar tamamlandı ✓";
      if (sel) {
        callout.style.left = ((sel.x / 340) * 100).toFixed(2) + "%";
        callout.style.top = ((sel.y / 270) * 100).toFixed(2) + "%";
      } else {
        callout.style.left = "50%";
        callout.style.top = "50%";
      }
    }

    // Cards list
    const q = appState.search.trim().toLocaleLowerCase("tr-TR");
    let visible =
      appState.filter === "pending"
        ? pending
        : appState.filter === "warning"
        ? warnings
        : appState.filter === "unreachable"
        ? unreach
        : delivered;
    if (q) {
      visible = visible.filter(
        (o) =>
          o.name.toLocaleLowerCase("tr-TR").includes(q) ||
          o.code.toLocaleLowerCase("tr-TR").includes(q) ||
          o.addr.toLocaleLowerCase("tr-TR").includes(q) ||
          o.pkg.toLocaleLowerCase("tr-TR").includes(q)
      );
    }

    const listWrap = $("ka-cards-list");
    if (!listWrap) return;
    const prevScrollTop = listWrap.scrollTop || 0;
    clearEl(listWrap);
    if (visible.length === 0) {
      listWrap.appendChild(el("div", "ka-empty", "Bu görünümde gönderi yok."));
      return;
    }

    visible.forEach((o, idx) => {
      const card = el("article", "ka-order-card" + (o.id === appState.selectedId ? " is-selected" : ""));
      card.setAttribute("data-order-id", String(o.id));
      card.addEventListener("click", () => selectOrderInPhone(o.id));
      const top = el("div", "ka-order-top");
      top.appendChild(el("span", "ka-rank", "#" + (idx + 1)));

      const meta = el("div", "ka-order-meta");
      const nameRow = el("div", "ka-order-name-row");
      nameRow.appendChild(el("strong", "", o.name));
      nameRow.appendChild(el("span", "ka-code-pill", "Kod: " + o.code));
      meta.appendChild(nameRow);

      const sub = el("div", "ka-order-sub");
      const phoneSpan = el("span", "ka-sub-phone");
      const phoneIco = svgEl("svg", { class: "icon", "aria-hidden": "true" });
      phoneIco.appendChild(svgEl("use", { href: "#i-call" }));
      phoneSpan.appendChild(phoneIco);
      phoneSpan.appendChild(document.createTextNode(o.phone));
      sub.appendChild(phoneSpan);
      meta.appendChild(sub);
      top.appendChild(meta);

      const arrows = el("div", "ka-order-arrows");
      const upBtn = el("button", "");
      upBtn.type = "button";
      upBtn.title = "Yukarı taşı";
      upBtn.setAttribute("aria-label", "Yukarı taşı");
      upBtn.disabled = idx === 0;
      const upIco = svgEl("svg", { class: "icon", "aria-hidden": "true" });
      upIco.appendChild(svgEl("use", { href: "#i-chev-u" }));
      upBtn.appendChild(upIco);
      upBtn.addEventListener("click", (e) => { e.stopPropagation(); moveOrder(o.id, -1); });

      const dnBtn = el("button", "");
      dnBtn.type = "button";
      dnBtn.title = "Aşağı taşı";
      dnBtn.setAttribute("aria-label", "Aşağı taşı");
      dnBtn.disabled = idx === visible.length - 1;
      const dnIco = svgEl("svg", { class: "icon", "aria-hidden": "true" });
      dnIco.appendChild(svgEl("use", { href: "#i-chev-d" }));
      dnBtn.appendChild(dnIco);
      dnBtn.addEventListener("click", (e) => { e.stopPropagation(); moveOrder(o.id, 1); });
      arrows.appendChild(upBtn);
      arrows.appendChild(dnBtn);
      top.appendChild(arrows);
      card.appendChild(top);

      card.appendChild(el("span", "ka-pkg-pill " + o.pkgClass, o.pkg));

      const addr = el("div", "ka-addr-box", o.addr);
      addr.title = "Konum ve teslimat düzenle";
      const infoRow = el("small", o.warn ? "warn" : "info");
      const infoIco = svgEl("svg", { class: "icon", "aria-hidden": "true" });
      infoIco.appendChild(svgEl("use", { href: o.warn ? "#i-warn-tri" : "#i-info-fill" }));
      infoRow.appendChild(infoIco);
      infoRow.appendChild(document.createTextNode(o.match));
      addr.appendChild(infoRow);
      addr.addEventListener("click", (e) => { e.stopPropagation(); openInPhoneModal("location", o); });
      card.appendChild(addr);

      const acts = el("div", "ka-actions");
      const makeBtn = (iconId, cls, title, handler) => {
        const b = el("button", "ka-act-btn " + cls);
        b.type = "button";
        b.title = title;
        b.setAttribute("aria-label", title);
        const ico = svgEl("svg", { class: "icon", "aria-hidden": "true" });
        ico.appendChild(svgEl("use", { href: iconId }));
        b.appendChild(ico);
        b.addEventListener("click", (e) => { e.stopPropagation(); handler(); });
        return b;
      };
      acts.appendChild(makeBtn("#i-call", "", "Ara", () => showToast(`Önizleme: ${o.phone} aranır.`)));
      acts.appendChild(makeBtn("#i-wa", "", "Mesaj Gönder", () => openInPhoneModal("msg", o)));
      acts.appendChild(makeBtn("#i-navi", "", "Yol Tarifi Başlat", () => openInPhoneModal("navi", o)));
      acts.appendChild(makeBtn("#i-box", "", "Konum & Teslimat Detayı", () => openInPhoneModal("location", o)));
      if (o.status !== "delivered") {
        acts.appendChild(makeBtn("#i-check", "confirm", "Teslim edildi olarak onayla", () => mutateOrder(o.id, "delivered", "", "Teslim edildi")));
      } else {
        acts.appendChild(makeBtn("#i-reset", "", "Bekleyenlere geri al", () => mutateOrder(o.id, "pending", "", "Geri alındı")));
      }
      card.appendChild(acts);
      listWrap.appendChild(card);
    });
    listWrap.scrollTop = prevScrollTop;
  }

  function selectOrderInPhone(orderId) {
    appState.selectedId = orderId;
    renderHeroIphone();
    const pending = appState.orders.filter((o) => o.status === "pending");
    const pendingIdx = pending.findIndex((o) => o.id === orderId);
    const noLabel = $("ka-no-label");
    if (noLabel && pendingIdx >= 0) noLabel.textContent = String(pendingIdx + 1);

    const listWrap = $("ka-cards-list");
    const cardEl = listWrap && listWrap.querySelector(`.ka-order-card[data-order-id="${orderId}"]`);
    if (cardEl && listWrap) {
      const bodyRect = listWrap.getBoundingClientRect();
      const cardRect = cardEl.getBoundingClientRect();
      const targetTop = Math.max(0, (listWrap.scrollTop || 0) + (cardRect.top - bodyRect.top) - 8);
      if (typeof listWrap.scrollTo === "function") {
        listWrap.scrollTo({ top: targetTop, behavior: "smooth" });
      } else {
        listWrap.scrollTop = targetTop;
      }
    }
  }

  function clearUndo() {
    if (appState.undoTimer) clearTimeout(appState.undoTimer);
    if (appState.undoTick) clearInterval(appState.undoTick);
    const t = $("ka-undo-toast");
    if (t) t.hidden = true;
  }

  function startUndo(prev, label) {
    clearUndo();
    appState.undoPrev = prev;
    appState.undoSec = 6;
    const t = $("ka-undo-toast");
    const msg = $("ka-undo-msg");
    const sec = $("ka-undo-sec");
    const fill = $("ka-undo-fill");
    if (t) t.hidden = false;
    if (msg) msg.textContent = label;
    if (sec) sec.textContent = "6";
    if (fill) {
      fill.style.transition = "none";
      fill.style.width = "100%";
      void fill.offsetWidth;
      fill.style.transition = "width 6s linear";
      fill.style.width = "0%";
    }
    appState.undoTick = setInterval(() => {
      appState.undoSec -= 1;
      if (sec && appState.undoSec >= 0) sec.textContent = String(appState.undoSec);
    }, 1000);
    appState.undoTimer = setTimeout(() => {
      clearUndo();
      appState.undoPrev = null;
    }, 6000);
  }

  function mutateOrder(id, nextStatus, reason, label) {
    const target = appState.orders.find((o) => o.id === id);
    if (!target) return;
    const prev = { id, status: target.status, reason: target.reason, queue: appState.pendingQueue, snap: appState.syncedSnap };
    target.status = nextStatus;
    target.reason = reason || "";

    if (appState.offline) {
      appState.pendingQueue += 1;
      showToast("Çevrimdışı kaydedildi — bağlantı gelince panele aktarılır.");
    } else {
      appState.syncedSnap = buildSnap();
      showToast(`${target.code}: ${label} — Yönetici paneli canlı güncellendi!`);
    }
    startUndo(prev, `${target.code} · ${label}`);
    renderHeroIphone();
    renderAdmin();
  }

  function moveOrder(id, dir) {
    const idx = appState.orders.findIndex((o) => o.id === id);
    const next = idx + dir;
    if (idx < 0 || next < 0 || next >= appState.orders.length) return;
    const tmp = appState.orders[idx];
    appState.orders[idx] = appState.orders[next];
    appState.orders[next] = tmp;
    renderHeroIphone();
  }

  function closeInPhoneModal() {
    const bd = $("ka-modal-backdrop");
    if (bd) bd.hidden = true;
    ["ka-sheet-location", "ka-sheet-navi", "ka-sheet-add", "ka-sheet-msg"].forEach((id) => {
      const n = $(id);
      if (n) n.hidden = true;
    });
  }

  function openInPhoneModal(kind, order) {
    const bd = $("ka-modal-backdrop");
    if (!bd) return;
    closeInPhoneModal();
    const o = order || appState.orders.find((x) => x.id === appState.selectedId) || appState.orders[0];
    if (o) {
      appState.editingOrderId = o.id;
      const setT = (id, v) => { const n = $(id); if (n) n.textContent = v; };
      setT("ka-loc-title", `Konum & Teslimat · ${o.name}`);
      setT("ka-loc-raw-code", `FİŞ (${o.code})`);
      setT("ka-loc-raw-addr", o.addr);
      if ($("ka-loc-clean-addr")) $("ka-loc-clean-addr").value = o.addr;
      setT("ka-navi-name", `#1 · ${o.name}`);
      setT("ka-navi-code", `Kod: ${o.code}`);
      setT("ka-navi-addr", o.addr);
      setT("ka-msg-name", o.name);
    }
    const target = $(`ka-sheet-${kind}`);
    if (target) {
      bd.hidden = false;
      target.hidden = false;
    }
  }

  function initHeroIphoneControls() {
    const phone = $("hero-iphone");
    const kaTheme = $("ka-btn-theme");
    if (kaTheme && phone) {
      kaTheme.addEventListener("click", () => {
        const next = phone.getAttribute("data-app-theme") === "dark" ? "light" : "dark";
        phone.setAttribute("data-app-theme", next);
      });
    }

    // Wire real in-phone modal controls
    document.querySelectorAll("[data-ka-close-modal]").forEach((b) => b.addEventListener("click", closeInPhoneModal));
    const bd = $("ka-modal-backdrop");
    if (bd) bd.addEventListener("click", (e) => { if (e.target === bd) closeInPhoneModal(); });
    if ($("ka-verified-banner")) $("ka-verified-banner").addEventListener("click", () => openInPhoneModal("location"));
    if ($("ka-btn-search-addr")) {
      $("ka-btn-search-addr").addEventListener("click", () => {
        const btn = $("ka-btn-search-addr");
        const input = $("ka-loc-clean-addr");
        const raw = input ? input.value.trim() : "";
        if (!raw) {
          showToast("Lütfen aranacak bir adres yazın.");
          if (input) input.focus();
          return;
        }
        const cleaned = cleanTurkishAddressDemo(raw).cleanAddress || raw;
        if (input) input.value = cleaned;
        const target =
          appState.orders.find((x) => x.id === appState.editingOrderId) ||
          appState.orders.find((x) => x.id === appState.selectedId) ||
          appState.orders[0];
        btn.disabled = true;
        btn.textContent = "Aranıyor...";
        setTimeout(() => {
          btn.disabled = false;
          btn.textContent = "Adresten Ara";
          if (target) {
            target.addr = cleaned;
            target.match = "Bina seviyesinde konum doğrulandı.";
            target.warn = false;
            target.x = 96 + ((cleaned.length * 17) % 150);
            target.y = 66 + ((cleaned.length * 13) % 92);
            appState.selectedId = target.id;
          }
          closeInPhoneModal();
          renderHeroIphone();
          showToast("Adres bulundu ve konum güncellendi.");
        }, 420);
      });
    }
    if ($("ka-btn-confirm-addr")) $("ka-btn-confirm-addr").addEventListener("click", () => { closeInPhoneModal(); showToast("Adres onaylandı ve pin güncellendi."); });
    if ($("ka-btn-move-pin")) $("ka-btn-move-pin").addEventListener("click", () => { closeInPhoneModal(); showToast("Önizleme: Harita linki koordinata çözüldü."); });
    if ($("ka-btn-paste-link")) $("ka-btn-paste-link").addEventListener("click", () => showToast("Örnek Google Maps linki yapıştırıldı."));
    if ($("ka-btn-copy-addr")) $("ka-btn-copy-addr").addEventListener("click", () => showToast("Adres kopyalandı (önizleme)."));
    if ($("ka-btn-pick-map")) $("ka-btn-pick-map").addEventListener("click", () => {
      closeInPhoneModal();
      showToast("Önizleme: Haritadan parmakla pin seçme modu.");
    });
    document.querySelectorAll(".ka-modal-sheet .ka-ms-seg button").forEach((b) => {
      b.addEventListener("click", () => {
        if (b.classList.contains("is-active")) return;
        const label = (b.textContent || "").trim();
        showToast(`Önizleme: "${label}" görünümü canlı uygulamada aktiftir.`);
      });
    });
    document.querySelectorAll("[data-ka-navi]").forEach((b) => b.addEventListener("click", () => {
      closeInPhoneModal();
      showToast(`${b.getAttribute("data-ka-navi")} önizleme olarak başlatılıyor.`);
    }));
    document.querySelectorAll("[data-ka-tpl]").forEach((b) => b.addEventListener("click", () => {
      closeInPhoneModal();
      showToast(`"${b.getAttribute("data-ka-tpl")}" şablonu hazırlandı.`);
    }));
    const noBtn = $("ka-btn-no-sort");
    const noMenu = $("ka-no-menu");
    const noLabel = $("ka-no-label");
    function closeNoMenu() {
      if (noMenu) noMenu.hidden = true;
      if (noBtn) noBtn.setAttribute("aria-expanded", "false");
    }
    function populateNoMenu() {
      if (!noMenu) return;
      clearEl(noMenu);
      const pending = appState.orders.filter((o) => o.status === "pending");
      if (pending.length === 0) {
        const empty = el("button", "", "—");
        empty.type = "button";
        empty.disabled = true;
        noMenu.appendChild(empty);
        return;
      }
      pending.forEach((o, idx) => {
        const num = idx + 1;
        const b = el("button", o.id === appState.selectedId ? "is-active" : "", String(num));
        b.type = "button";
        b.setAttribute("role", "menuitem");
        b.title = `${num} · ${o.name} (${o.code})`;
        b.addEventListener("click", (e) => {
          e.stopPropagation();
          appState.filter = "pending";
          closeNoMenu();
          selectOrderInPhone(o.id);
          showToast(`#${num} · ${o.code} seçildi.`);
        });
        noMenu.appendChild(b);
      });
    }
    if (noBtn && noMenu) {
      noBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const open = noMenu.hidden;
        if (open) populateNoMenu();
        noMenu.hidden = !open;
        noBtn.setAttribute("aria-expanded", String(open));
      });
      document.addEventListener("click", (e) => {
        if (!noMenu.hidden && !noMenu.contains(e.target) && e.target !== noBtn) closeNoMenu();
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !noMenu.hidden) closeNoMenu();
      });
    }

    const kaOff = $("ka-btn-offline");
    if (kaOff) {
      kaOff.addEventListener("click", () => {
        appState.offline = !appState.offline;
        kaOff.setAttribute("aria-pressed", String(appState.offline));
        kaOff.classList.toggle("is-active", appState.offline);
        if (!appState.offline && appState.pendingQueue > 0) {
          const n = appState.pendingQueue;
          appState.pendingQueue = 0;
          appState.syncedSnap = buildSnap();
          showToast(`Bağlantı geldi! ${n} kayıt bulut paneline aktarıldı.`);
        } else {
          showToast(appState.offline ? "Çevrimdışı vektör harita ve kuyruk aktif." : "Çevrimiçi moda dönüldü.");
        }
        renderHeroIphone();
        renderAdmin();
      });
    }

    function sortPhoneNearest() {
      const pending = appState.orders.filter((o) => o.status === "pending");
      const rest = appState.orders.filter((o) => o.status !== "pending");
      const optIdx = optimizeRoute2Opt(pending, { x: 40, y: 210 });
      appState.orders = optIdx.map((i) => pending[i]).concat(rest);
      renderHeroIphone();
      showToast("Telefon içi duraklar 2-Opt ile en kısa sıraya alındı.");
    }
    const routeBtn = $("ka-btn-route-opt");
    if (routeBtn) {
      routeBtn.addEventListener("click", () => {
        appState.showRouteLine = !appState.showRouteLine;
        routeBtn.classList.toggle("is-active", appState.showRouteLine);
        routeBtn.setAttribute("aria-pressed", String(appState.showRouteLine));
        renderHeroIphone();
        showToast(appState.showRouteLine ? "Rota çizgisi açıldı" : "Rota çizgisi gizlendi");
      });
    }
    if ($("ka-btn-sort")) $("ka-btn-sort").addEventListener("click", sortPhoneNearest);
    if ($("ka-btn-nearest")) $("ka-btn-nearest").addEventListener("click", sortPhoneNearest);

    if ($("ka-btn-add-order")) {
      $("ka-btn-add-order").addEventListener("click", () => openInPhoneModal("add"));
    }
    if ($("ka-btn-ai-scan-add")) {
      $("ka-btn-ai-scan-add").addEventListener("click", () => {
        const num = appState.orders.length + 1;
        appState.orders.unshift({
          id: Date.now(),
          code: `EK-${num + 1}`,
          name: "De*** Sa***",
          phone: "0532 *** ** " + (10 + (num * 7) % 80),
          pkg: "STANDART KOLİ • 1 ADET",
          pkgClass: "standard",
          addr: `Yeni Mah. ${100 + num}. Sokak No:**, Merkez`,
          match: "Bina seviyesinde konum doğrulandı.",
          warn: false,
          pinColor: "#007aff",
          x: 68 + ((num * 53) % 200),
          y: 52 + ((num * 41) % 130),
          pieces: 1,
          status: "pending",
          reason: "",
        });
        appState.filter = "pending";
        if (!appState.offline) appState.syncedSnap = buildSnap();
        closeInPhoneModal();
        renderHeroIphone();
        renderAdmin();
        showToast("AI OCR ile örnek fiş eklendi!");
      });
    }

    const svg = document.querySelector(".ka-map-svg");
    if ($("ka-zoom-in") && svg) $("ka-zoom-in").addEventListener("click", () => {
      appState.zoom = Math.min(1.45, appState.zoom + 0.15);
      svg.style.transform = `scale(${appState.zoom.toFixed(2)})`;
    });
    if ($("ka-zoom-out") && svg) $("ka-zoom-out").addEventListener("click", () => {
      appState.zoom = Math.max(1, appState.zoom - 0.15);
      svg.style.transform = `scale(${appState.zoom.toFixed(2)})`;
    });
    if ($("ka-gps-center") && svg) $("ka-gps-center").addEventListener("click", () => {
      appState.zoom = 1;
      svg.style.transform = "scale(1)";
      showToast("Harita merkeze odaklandı.");
    });

    document.querySelectorAll("[data-ka-view]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-ka-view]").forEach((b) => b.classList.toggle("is-active", b === btn));
        const map = $("ka-map-area");
        if (map) map.classList.toggle("is-collapsed", btn.getAttribute("data-ka-view") === "list");
      });
    });

    document.querySelectorAll("[data-ka-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        appState.filter = btn.getAttribute("data-ka-filter") || "pending";
        renderHeroIphone();
      });
    });

    if ($("ka-search-input")) {
      $("ka-search-input").addEventListener("input", (e) => {
        appState.search = e.target.value || "";
        renderHeroIphone();
      });
    }

    if ($("ka-undo-btn")) {
      $("ka-undo-btn").addEventListener("click", () => {
        if (!appState.undoPrev) return;
        const p = appState.undoPrev;
        const t = appState.orders.find((o) => o.id === p.id);
        if (t) { t.status = p.status; t.reason = p.reason; }
        appState.pendingQueue = p.queue;
        appState.syncedSnap = p.snap;
        appState.undoPrev = null;
        clearUndo();
        renderHeroIphone();
        renderAdmin();
        showToast("İşlem geri alındı.");
      });
    }

    const fg = $("admin-filter-group");
    if (fg) {
      fg.querySelectorAll("[data-courier]").forEach((btn) => {
        btn.addEventListener("click", () => {
          appState.adminFilter = btn.getAttribute("data-courier") || "all";
          fg.querySelectorAll("[data-courier]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
          renderAdmin();
        });
      });
    }

    renderHeroIphone();
    renderAdmin();
  }

  /* ---------------- Apple Horizontal Feature Carousel ---------------- */
  function initCarousel() {
    const track = $("apple-carousel");
    const prevBtn = $("carousel-prev");
    const nextBtn = $("carousel-next");
    if (!track || !prevBtn || !nextBtn) return;

    function updateNav() {
      const maxScroll = track.scrollWidth - track.clientWidth - 2;
      prevBtn.disabled = track.scrollLeft <= 2;
      nextBtn.disabled = track.scrollLeft >= maxScroll;
    }

    function stepAmount() {
      const card = track.querySelector(".g-card");
      return card ? card.offsetWidth + 20 : 380;
    }

    prevBtn.addEventListener("click", () => {
      track.scrollBy({ left: -stepAmount(), behavior: "smooth" });
    });
    nextBtn.addEventListener("click", () => {
      track.scrollBy({ left: stepAmount(), behavior: "smooth" });
    });
    track.addEventListener("scroll", updateNav, { passive: true });
    window.addEventListener("resize", updateNav);
    updateNav();
  }

  /* ---------------- 6-Step Apple Pinned iPhone Film ---------------- */
  function initCinemaFilm() {
    const steps = Array.from(document.querySelectorAll("[data-film-step]"));
    const slides = Array.from(document.querySelectorAll("[data-cinema-slide]"));
    const pills = Array.from(document.querySelectorAll("[data-film-jump]"));
    if (!steps.length) return;

    function setStep(idx) {
      const i = Math.max(0, Math.min(steps.length - 1, idx));
      steps.forEach((s, k) => s.classList.toggle("is-active", k === i));
      slides.forEach((s, k) => s.classList.toggle("is-active", k === i));
      pills.forEach((p, k) => p.classList.toggle("is-active", k === i));
    }

    pills.forEach((p) => {
      p.addEventListener("click", () => setStep(Number(p.getAttribute("data-film-jump")) || 0));
    });

    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((en) => {
            if (en.isIntersecting) setStep(Number(en.target.getAttribute("data-film-step")) || 0);
          });
        },
        { rootMargin: "-35% 0px -40% 0px", threshold: 0.05 }
      );
      steps.forEach((s) => io.observe(s));
    }
    setStep(0);
  }

  /* ---------------- Interactive 2-Opt, Address & Door Lab ---------------- */
  function initLab() {
    const svg = $("hero-map-svg");
    const routeLayer = $("hero-route-layer");
    const pinsLayer = $("hero-pins-layer");
    const tooltip = $("hero-pin-tooltip");
    const banner = $("tap-sort-banner");
    if (svg && routeLayer && pinsLayer) {
      const depot = { x: 74, y: 278, label: "Merkez Depo" };
      const initial = [
        { x: 152, y: 100, label: "Durak A" },
        { x: 525, y: 272, label: "Durak B" },
        { x: 168, y: 242, label: "Durak C" },
        { x: 556, y: 88, label: "Durak D" },
        { x: 266, y: 282, label: "Durak E" },
        { x: 378, y: 84, label: "Durak F" },
        { x: 274, y: 138, label: "Durak G" },
        { x: 468, y: 185, label: "Durak H" },
      ];
      const PX_TO_KM = 1 / 42;
      let stops = initial.map((s) => ({ ...s }));
      let order = [0, 1, 2, 3, 4, 5, 6, 7];
      let baseKm = calculateRouteDistance(stops, order, depot) * PX_TO_KM;
      let tapMode = false;
      let tapPick = [];

      function renderLabMap() {
        clearEl(routeLayer);
        clearEl(pinsLayer);
        const pts = [depot].concat(order.map((i) => stops[i]).filter(Boolean));
        const d = pts.map((p, i) => (i === 0 ? "M" : "L") + p.x.toFixed(1) + " " + p.y.toFixed(1)).join(" ");
        routeLayer.appendChild(svgEl("path", { d, fill: "none", stroke: "#fff", "stroke-width": "9", "stroke-linecap": "round", "stroke-linejoin": "round", opacity: "0.9" }));
        routeLayer.appendChild(svgEl("path", { d, fill: "none", stroke: tapMode ? "#ff9500" : "#007aff", "stroke-width": "5.5", "stroke-linecap": "round", "stroke-linejoin": "round" }));
        routeLayer.appendChild(svgEl("path", { d, fill: "none", stroke: "#96e5ff", "stroke-width": "2", class: "route-flow" }));

        const dg = svgEl("g");
        dg.appendChild(svgEl("circle", { cx: depot.x, cy: depot.y, r: "14", class: "pulse-ring" }));
        dg.appendChild(svgEl("circle", { cx: depot.x, cy: depot.y, r: "11", fill: "#0066ff", stroke: "#fff", "stroke-width": "3" }));
        pinsLayer.appendChild(dg);

        order.forEach((sIdx, rank) => {
          const s = stops[sIdx];
          if (!s) return;
          const pickPos = tapPick.indexOf(sIdx);
          const color = tapMode ? (pickPos >= 0 ? "#34c759" : "#ff9500") : "#007aff";
          const g = svgEl("g", { transform: `translate(${s.x.toFixed(1)} ${s.y.toFixed(1)})`, style: "cursor:pointer" });
          g.appendChild(svgEl("circle", { r: "13", fill: color, stroke: "#fff", "stroke-width": "2.6" }));
          const t = svgEl("text", { y: "4", "text-anchor": "middle", fill: "#fff", "font-size": "11", "font-weight": "800" });
          t.textContent = tapMode && pickPos >= 0 ? String(pickPos + 1) : String(rank + 1);
          g.appendChild(t);
          g.addEventListener("pointerenter", () => {
            if (!tooltip) return;
            tooltip.textContent = `${rank + 1}. ${s.label} · ${(distanceBetween(depot, s) * PX_TO_KM).toFixed(1)} km`;
            tooltip.style.left = (s.x / 640) * 100 + "%";
            tooltip.style.top = (s.y / 360) * 100 + "%";
            tooltip.hidden = false;
          });
          g.addEventListener("pointerleave", () => { if (tooltip) tooltip.hidden = true; });
          g.addEventListener("click", (e) => {
            e.stopPropagation();
            if (!tapMode || tapPick.includes(sIdx)) return;
            tapPick.push(sIdx);
            if (tapPick.length === stops.length) {
              order = tapPick.slice();
              tapMode = false;
              tapPick = [];
              if (banner) banner.hidden = true;
              if ($("btn-toggle-tap-sort")) $("btn-toggle-tap-sort").setAttribute("aria-pressed", "false");
              showToast("Özel rota sıranız uygulandı.");
            } else if (banner) {
              banner.textContent = `Sıradaki durağa dokun (${tapPick.length}/${stops.length})`;
            }
            renderLabMap();
          });
          pinsLayer.appendChild(g);
        });

        const curr = calculateRouteDistance(stops, order, depot) * PX_TO_KM;
        const pct = baseKm > 0 ? Math.max(0, Math.round((1 - curr / baseKm) * 100)) : 0;
        if ($("metric-initial-km")) $("metric-initial-km").textContent = baseKm.toFixed(1) + " km";
        if ($("metric-optimized-km")) $("metric-optimized-km").textContent = curr.toFixed(1) + " km";
        if ($("metric-saved-pct")) $("metric-saved-pct").textContent = (pct > 0 ? "-" : "") + pct + " %";
        if ($("metric-stop-count")) $("metric-stop-count").textContent = String(stops.length);
      }

      svg.addEventListener("click", (e) => {
        if (tapMode || stops.length >= 14) return;
        const r = svg.getBoundingClientRect();
        const x = Math.max(30, Math.min(610, ((e.clientX - r.left) / r.width) * 640));
        const y = Math.max(30, Math.min(330, ((e.clientY - r.top) / r.height) * 360));
        stops.push({ x, y, label: `Durak #${stops.length + 1}` });
        order.push(stops.length - 1);
        baseKm = Math.max(baseKm, calculateRouteDistance(stops, order, depot) * PX_TO_KM);
        renderLabMap();
      });
      if ($("btn-optimize-route")) $("btn-optimize-route").addEventListener("click", () => {
        const before = calculateRouteDistance(stops, order, depot) * PX_TO_KM;
        if (before > baseKm) baseKm = before;
        order = optimizeRoute2Opt(stops, depot);
        renderLabMap();
        const after = calculateRouteDistance(stops, order, depot) * PX_TO_KM;
        showToast(before - after > 0.1 ? `2-Opt tamamlandı: ${(before - after).toFixed(1)} km kısaldı.` : "Rota zaten en kısa sırada.");
      });
      if ($("btn-shuffle-route")) $("btn-shuffle-route").addEventListener("click", () => {
        for (let i = order.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = order[i]; order[i] = order[j]; order[j] = tmp;
        }
        baseKm = calculateRouteDistance(stops, order, depot) * PX_TO_KM;
        renderLabMap();
      });
      if ($("btn-toggle-tap-sort")) $("btn-toggle-tap-sort").addEventListener("click", (e) => {
        tapMode = !tapMode;
        tapPick = [];
        e.currentTarget.setAttribute("aria-pressed", String(tapMode));
        if (banner) { banner.hidden = !tapMode; banner.textContent = `Duraklara sırayla dokun (0/${stops.length})`; }
        renderLabMap();
      });
      if ($("btn-reset-route")) $("btn-reset-route").addEventListener("click", () => {
        stops = initial.map((s) => ({ ...s }));
        order = [0, 1, 2, 3, 4, 5, 6, 7];
        baseKm = calculateRouteDistance(stops, order, depot) * PX_TO_KM;
        tapMode = false;
        tapPick = [];
        if (banner) banner.hidden = true;
        renderLabMap();
      });
      renderLabMap();
    }

    // Address Cleaner
    const addrIn = $("address-test-input");
    const addrOut = $("address-test-output");
    const addrFix = $("address-test-fixes");
    function runAddr() {
      if (!addrIn || !addrOut) return;
      const res = cleanTurkishAddressDemo(addrIn.value);
      addrOut.textContent = res.cleanAddress || "—";
      if (addrFix) {
        clearEl(addrFix);
        res.fixes.forEach((f) => addrFix.appendChild(el("span", "badge-fix", f)));
      }
    }
    if ($("btn-test-address")) $("btn-test-address").addEventListener("click", runAddr);
    document.querySelectorAll("[data-address-example]").forEach((b) => {
      b.addEventListener("click", () => {
        if (addrIn) addrIn.value = b.getAttribute("data-address-example") || "";
        runAddr();
      });
    });
    runAddr();

    // Door Number Lab
    const expIn = $("door-expected-input");
    const candIn = $("door-candidate-input");
    const dRes = $("door-lab-result");
    const dVer = $("door-lab-verdict");
    const dDet = $("door-lab-detail");
    function runDoor() {
      if (!expIn || !candIn || !dRes || !dVer || !dDet) return;
      const r = compareDoorNumbersDemo(expIn.value, candIn.value);
      dRes.className = "door-result " + (r.verdict === "building_verified" ? "is-match" : r.verdict === "reject_wrong_building" ? "is-reject" : "is-warn");
      dVer.textContent = r.message;
      dDet.textContent = `Beklenen: ${r.expected || "—"} · Aday: ${r.candidate || "—"}`;
    }
    if ($("btn-compare-door")) $("btn-compare-door").addEventListener("click", runDoor);
    document.querySelectorAll("[data-door-exp]").forEach((b) => {
      b.addEventListener("click", () => {
        if (expIn) expIn.value = b.getAttribute("data-door-exp") || "";
        if (candIn) candIn.value = b.getAttribute("data-door-cand") || "";
        runDoor();
      });
    });
    runDoor();
  }

  /* ---------------- ROI, Chrome & Modal ---------------- */
  function initRoi() {
    const ids = ["roi-couriers", "roi-stops", "roi-seconds", "roi-km", "roi-reduction", "roi-cost"];
    if (!$(ids[0])) return;
    function update() {
      const vals = {
        couriers: Number($("roi-couriers").value),
        stopsPerDay: Number($("roi-stops").value),
        manualSecondsPerStop: Number($("roi-seconds").value),
        dailyKmPerVehicle: Number($("roi-km").value),
        routeReductionPct: Number($("roi-reduction").value),
        costPerKm: Number($("roi-cost").value),
      };
      $("roi-couriers-val").textContent = String(vals.couriers);
      $("roi-stops-val").textContent = String(vals.stopsPerDay);
      $("roi-seconds-val").textContent = vals.manualSecondsPerStop + " sn";
      $("roi-km-val").textContent = vals.dailyKmPerVehicle + " km";
      $("roi-reduction-val").textContent = "%" + vals.routeReductionPct;
      $("roi-cost-val").textContent = vals.costPerKm + " ₺";
      const r = computeRoiScenario(vals);
      $("roi-hours-saved").textContent = formatTr(r.monthlyHoursSaved) + " sa.";
      $("roi-km-saved").textContent = formatTr(r.monthlyKmSaved) + " km";
      $("roi-fuel-saved").textContent = formatTr(r.monthlyFuelSavedTry) + " ₺";
      $("roi-yearly-saved").textContent = formatTr(r.yearlyFuelSavedTry) + " ₺";
      $("roi-bar-current-label").textContent = formatTr(r.currentMonthlyKm) + " km / ay";
      $("roi-bar-optimized-label").textContent = formatTr(r.optimizedMonthlyKm) + " km / ay";
      $("roi-bar-optimized").style.width = Math.max(8, 100 - vals.routeReductionPct) + "%";
    }
    ids.forEach((id) => $(id).addEventListener("input", update));
    update();
  }

  function initChrome() {
    const html = document.documentElement;
    const tb = $("btn-theme-toggle");
    if (tb) {
      tb.addEventListener("click", () => {
        const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
        html.setAttribute("data-theme", next);
        tb.setAttribute("aria-pressed", String(next === "dark"));
      });
    }
    const mb = $("btn-mobile-menu");
    const nav = $("main-nav");
    if (mb && nav) {
      mb.addEventListener("click", () => {
        const open = mb.getAttribute("aria-expanded") === "true";
        mb.setAttribute("aria-expanded", String(!open));
        nav.classList.toggle("is-open", !open);
      });
      nav.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => {
        mb.setAttribute("aria-expanded", "false");
        nav.classList.remove("is-open");
      }));
    }

    const fill = $("scroll-progress-fill");
    const topNav = $("top-nav");
    const navLinks = Array.from(document.querySelectorAll('#main-nav a[href^="#"]'));
    const navSections = navLinks
      .map((a) => ({ link: a, el: document.querySelector(a.getAttribute("href")) }))
      .filter((item) => item.el);

    function updateActiveNav() {
      if (!navSections.length) return;
      const offset = window.scrollY + 180;
      let activeItem = navSections[0];
      for (const item of navSections) {
        if (item.el.offsetTop <= offset) activeItem = item;
      }
      navLinks.forEach((a) => a.classList.toggle("is-active", a === activeItem.link));
    }

    function updateScrollChrome() {
      if (topNav) topNav.classList.toggle("is-scrolled", window.scrollY > 36);
      updateActiveNav();
      if (!fill) return;
      const h = document.documentElement.scrollHeight - window.innerHeight;
      fill.style.width = (h > 0 ? Math.min(100, Math.max(0, (window.scrollY / h) * 100)) : 0).toFixed(1) + "%";
    }
    window.addEventListener("scroll", updateScrollChrome, { passive: true });
    updateScrollChrome();

    const reveals = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window) || reducedMotion) {
      reveals.forEach((r) => r.classList.add("is-visible"));
    } else {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) { e.target.classList.add("is-visible"); io.unobserve(e.target); }
        });
      }, { threshold: 0.02, rootMargin: "120px 0px 120px 0px" });
      reveals.forEach((r) => io.observe(r));
    }

    const modal = $("demo-modal");
    [$("btn-open-demo"), $("btn-hero-demo"), $("btn-open-demo-footer")].filter(Boolean).forEach((b) =>
      b.addEventListener("click", () => { if (modal) modal.hidden = false; })
    );
    if ($("btn-close-demo")) $("btn-close-demo").addEventListener("click", () => { if (modal) modal.hidden = true; });
    if (modal) modal.addEventListener("click", (e) => { if (e.target === modal) modal.hidden = true; });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && modal && !modal.hidden) modal.hidden = true; });
    if ($("demo-form")) $("demo-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const comp = ($("demo-company") && $("demo-company").value.trim()) || "Ekibiniz";
      const fb = $("demo-form-feedback");
      if (fb) fb.textContent = `${comp} için önizleme talebiniz hazırlandı. Bilgiler tarayıcınızdan dışarı gönderilmez.`;
      showToast("Demo önizlemesi hazırlandı.");
    });

    if (finePointer && !reducedMotion) {
      document.querySelectorAll("[data-magnetic]").forEach((btn) => {
        btn.addEventListener("mousemove", (e) => {
          const r = btn.getBoundingClientRect();
          const dx = Math.max(-5, Math.min(5, ((e.clientX - r.left) / r.width - 0.5) * 10));
          const dy = Math.max(-5, Math.min(5, ((e.clientY - r.top) / r.height - 0.5) * 10));
          btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
        });
        btn.addEventListener("mouseleave", () => {
          btn.style.transform = "";
        });
      });
    }
  }

  function init() {
    initChrome();
    initHeroIphoneControls();
    initCarousel();
    initCinemaFilm();
    initLab();
    initRoi();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
