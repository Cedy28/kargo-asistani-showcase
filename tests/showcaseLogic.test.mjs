import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { describe, it } from "node:test";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appJsPath = path.resolve(__dirname, "..", "app.js");

function loadShowcaseCore() {
  const code = fs.readFileSync(appJsPath, "utf8");
  const context = {
    window: {},
    document: null,
    localStorage: { getItem: () => null, setItem: () => {} },
    navigator: { onLine: true },
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    console,
    Math,
    Date,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    JSON,
  };
  context.globalThis = context;
  context.self = context;
  vm.runInNewContext(code, context, { filename: "showcase/app.js" });
  const core = context.KargoShowcaseCore || context.window.KargoShowcaseCore;
  assert.ok(core, "showcase/app.js must expose KargoShowcaseCore");
  return core;
}

describe("Kargo Asistanı Showcase Core Logic", () => {
  it("optimizes a tangled route via Nearest-Neighbor + 2-Opt and visits every stop once", () => {
    const { calculateRouteDistance, optimizeRoute2Opt } = loadShowcaseCore();
    const stops = [
      { id: "s1", x: 100, y: 120 },
      { id: "s2", x: 520, y: 310 },
      { id: "s3", x: 120, y: 290 },
      { id: "s4", x: 500, y: 110 },
      { id: "s5", x: 240, y: 300 },
      { id: "s6", x: 380, y: 100 },
      { id: "s7", x: 230, y: 110 },
      { id: "s8", x: 390, y: 305 },
    ];
    const startDepot = { x: 80, y: 200 };
    const messyOrder = [0, 1, 2, 3, 4, 5, 6, 7];
    const messyDist = calculateRouteDistance(stops, messyOrder, startDepot);
    const optimizedOrder = optimizeRoute2Opt(stops, startDepot);
    const optDist = calculateRouteDistance(stops, optimizedOrder, startDepot);

    assert.equal(optimizedOrder.length, stops.length);
    assert.deepEqual([...optimizedOrder].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6, 7]);
    assert.ok(optDist < messyDist, `Expected optimized (${optDist}) < messy (${messyDist})`);
  });

  it("cleans duplicate Turkish neighborhood and glued street/door tokens without inventing words", () => {
    const { cleanTurkishAddressDemo } = loadShowcaseCore();
    const input = "Bahçelievler Mah bahçelievler mahallesi 7077.sokak no:12kat:3daire10";
    const result = cleanTurkishAddressDemo(input);

    assert.ok(result && typeof result.cleanAddress === "string");
    assert.ok(Array.isArray(result.fixes) && result.fixes.length >= 2);
    assert.match(result.cleanAddress, /Bahçelievler Mah\./i);
    assert.equal((result.cleanAddress.match(/bahçelievler/gi) || []).length, 1);
    assert.match(result.cleanAddress, /7077\.\s*Sokak/i);
    assert.match(result.cleanAddress, /No:\s*12/i);
    assert.match(result.cleanAddress, /Kat:\s*3/i);
    assert.match(result.cleanAddress, /Daire:\s*10/i);

    const dupShort = cleanTurkishAddressDemo("ÖrnekMah.Mah. 104.sokak no:12kat:3daire8");
    assert.equal(dupShort.cleanAddress, "Örnek Mah. 104. Sokak No:12 Kat:3 Daire:8");
    assert.ok(!dupShort.cleanAddress.includes(".."), "Must never produce double dots");
  });

  it("treats untrusted HTML/script strings strictly as plain text in address cleaner (negative XSS test)", () => {
    const { cleanTurkishAddressDemo } = loadShowcaseCore();
    const payload = '<img src=x onerror="alert(1)"> <script>evil()</script> Çınar Mah.';
    const result = cleanTurkishAddressDemo(payload);
    assert.ok(typeof result.cleanAddress === "string");
    assert.ok(!result.cleanAddress.includes("<script>"), "Should strip or neutralize raw script tags in clean output");
    assert.ok(!result.cleanAddress.includes("onerror="), "Should neutralize inline event handler tokens");
  });

  it("classifies Turkish mobile vs 0850 proxy phone numbers and preserves extension codes", () => {
    const { classifyPhoneDemo } = loadShowcaseCore();
    const mobile = classifyPhoneDemo("0500 000 00 01");
    assert.equal(mobile.type, "mobile");
    assert.equal(mobile.whatsappEnabled, true);

    const proxy = classifyPhoneDemo("0850 222 33 44 dahili: 4821");
    assert.equal(proxy.type, "proxy");
    assert.equal(proxy.whatsappEnabled, false);
    assert.equal(proxy.ext, "4821");
  });

  it("computes transparent monthly ROI scenario metrics", () => {
    const { computeRoiScenario } = loadShowcaseCore();
    const roi = computeRoiScenario({
      couriers: 5,
      stopsPerDay: 40,
      manualSecondsPerStop: 45,
      dailyKmPerVehicle: 100,
      routeReductionPct: 12,
      costPerKm: 5,
      workDaysPerMonth: 26,
    });
    assert.equal(roi.monthlyHoursSaved, 65);
    assert.equal(roi.monthlyKmSaved, 1560);
    assert.equal(roi.monthlyFuelSavedTry, 7800);
    assert.ok(roi.optimizedMonthlyKm < roi.currentMonthlyKm);
  });

  it("normalizes and strictly compares Turkish outer door numbers while ignoring inner flat/floor tokens", () => {
    const { normalizeDoorNumberDemo, compareDoorNumbersDemo } = loadShowcaseCore();
    assert.equal(normalizeDoorNumberDemo("No: 12/A"), "12A");
    assert.equal(normalizeDoorNumberDemo("012 a"), "12A");
    assert.equal(normalizeDoorNumberDemo("No: 12-14"), "12-14");

    const exactMatch = compareDoorNumbersDemo("No: 12/A Kat:3 Daire:5", "012 A");
    assert.equal(exactMatch.verdict, "building_verified");

    const wrongBuilding = compareDoorNumbersDemo("No: 12 Daire:5", "No: 120");
    assert.equal(wrongBuilding.verdict, "reject_wrong_building");

    const rangeMismatch = compareDoorNumbersDemo("No: 12-14", "1214");
    assert.equal(rangeMismatch.verdict, "reject_wrong_building");

    const blockAndFlatIgnored = compareDoorNumbersDemo("B Blok Daire:7 No:9", "9");
    assert.equal(blockAndFlatIgnored.verdict, "building_verified");
  });
});
