import { test } from "node:test";
import assert from "node:assert/strict";
import {
  getYearsTracking,
  getBitcoinAgeYears,
  buildCpiIndex,
  calculateCashCounterfactual,
  describeLossFraction,
  scaleInvestmentResult,
  scaleCashResult,
  buildPageTitle,
  headlineForTitle,
  buildDeathMetaDescription,
  type DeathEvent,
} from "./calculations.ts";

function makeDeath(date: string): DeathEvent {
  return {
    date,
    bitcoinPrice: 100,
    articleTitle: "x",
    person: "x",
    publicationName: "x",
    jobTitle: "x",
    slug: "x",
    type: "x",
  };
}

test("den před výročím 2026 = 15 let", () => {
  assert.equal(getYearsTracking(new Date(2026, 9, 14)), 15);
});

test("v den výročí 2026 (15.10.) = 16 let", () => {
  assert.equal(getYearsTracking(new Date(2026, 9, 15)), 16);
});

test("dnes (2026-06-03) = 15 let", () => {
  assert.equal(getYearsTracking(new Date(2026, 5, 3)), 15);
});

test("den po výročí 2026 = 16 let", () => {
  assert.equal(getYearsTracking(new Date(2026, 9, 16)), 16);
});

test("v den výročí 2027 (15.10.) = 17 let", () => {
  assert.equal(getYearsTracking(new Date(2027, 9, 15)), 17);
});

test("těsně po startu (16.10.2010) = 0 let", () => {
  assert.equal(getYearsTracking(new Date(2010, 9, 16)), 0);
});

test("první výročí (15.10.2011) = 1 rok", () => {
  assert.equal(getYearsTracking(new Date(2011, 9, 15)), 1);
});

test("věk BTC: dnes (2026-06-18) = 17 let", () => {
  assert.equal(getBitcoinAgeYears(new Date(2026, 5, 18)), 17);
});

test("věk BTC: den před výročím (2026-01-02) = 16 let", () => {
  assert.equal(getBitcoinAgeYears(new Date(2026, 0, 2)), 16);
});

test("věk BTC: v den výročí (2026-01-03) = 17 let", () => {
  assert.equal(getBitcoinAgeYears(new Date(2026, 0, 3)), 17);
});

test("věk BTC: přechod na 18 (2027-01-03) = 18 let", () => {
  assert.equal(getBitcoinAgeYears(new Date(2027, 0, 3)), 18);
});

test("věk BTC: genesis (2009-01-03) = 0 let", () => {
  assert.equal(getBitcoinAgeYears(new Date(2009, 0, 3)), 0);
});

test("věk BTC: první výročí (2010-01-03) = 1 rok", () => {
  assert.equal(getBitcoinAgeYears(new Date(2010, 0, 3)), 1);
});

// ── cash counterfactual ──────────────────────────────────────────────────────

test("CPI index: báze prvního roku = 100, kumulace měr", () => {
  const idx = buildCpiIndex({ "2020": 5, "2021": 10, "2022": 2 });
  assert.equal(idx[2020], 100);
  assert.ok(Math.abs(idx[2021] - 110) < 1e-9);
  assert.ok(Math.abs(idx[2022] - 112.2) < 1e-9);
});

test("koruna: vklad v posledním roce neztratí nic (0 %)", () => {
  const r = calculateCashCounterfactual([makeDeath("6/1/2022")], 1000, {
    "2020": 5,
    "2021": 10,
    "2022": 2,
  }, { now: new Date(2022, 5, 1) });
  assert.equal(r.nominal, 1000);
  assert.equal(r.latestYear, 2022);
  assert.ok(Math.abs(r.realValue - 1000) < 1e-9);
  assert.ok(Math.abs(r.lossPct - 0) < 1e-9);
});

test("koruna: starší vklad ztratil kupní sílu (záporné %)", () => {
  const r = calculateCashCounterfactual([makeDeath("6/1/2020")], 1000, {
    "2020": 5,
    "2021": 10,
    "2022": 2,
  }, { now: new Date(2022, 5, 1) });
  assert.ok(Math.abs(r.realValue - (1000 * 100) / 112.2) < 1e-6);
  assert.ok(r.lossPct < 0);
  assert.ok(Math.abs(r.lossPct - ((100 / 112.2 - 1) * 100)) < 1e-6);
});

test("koruna: rok mimo tabulku se clampne (today = poslední rok tabulky)", () => {
  const rates = { "2020": 5, "2021": 10, "2022": 2 };
  const opts = { now: new Date(2022, 5, 1) };
  const future = calculateCashCounterfactual([makeDeath("6/1/2026")], 1000, rates, opts);
  assert.ok(Math.abs(future.realValue - 1000) < 1e-9);
  const past = calculateCashCounterfactual([makeDeath("6/1/2015")], 1000, rates, opts);
  assert.ok(Math.abs(past.realValue - (1000 * 100) / 112.2) < 1e-6);
});

test("koruna: nominál = počet × vklad", () => {
  const r = calculateCashCounterfactual(
    [makeDeath("6/1/2020"), makeDeath("6/1/2021"), makeDeath("6/1/2022")],
    1000,
    { "2020": 5, "2021": 10, "2022": 2 },
    { now: new Date(2022, 5, 1) },
  );
  assert.equal(r.nominal, 3000);
});

test("koruna: nevyplněné roky po tabulce se dopočítají odhadem", () => {
  // tabulka končí 2022; „dnešek" 2024 → dopočítá 2023 a 2024 po 2,5 %
  const r = calculateCashCounterfactual([makeDeath("6/1/2022")], 1000, { "2022": 0 }, {
    estimateRate: 2.5,
    now: new Date(2024, 5, 1),
  });
  assert.equal(r.latestYear, 2024);
  const expected = 1000 / 1.025 ** 2; // CPI(2022)/CPI(2024) = 1 / 1.025^2
  assert.ok(Math.abs(r.realValue - expected) < 1e-6, `realValue ${r.realValue} vs ${expected}`);
  assert.ok(r.lossPct < 0);
});

test("koruna: vklad v běžícím (dopočítaném) roce neztratí nic", () => {
  const r = calculateCashCounterfactual([makeDeath("6/1/2024")], 1000, { "2022": 0 }, {
    estimateRate: 2.5,
    now: new Date(2024, 5, 1),
  });
  assert.equal(r.latestYear, 2024);
  assert.ok(Math.abs(r.realValue - 1000) < 1e-9);
});

test("koruna: výchozí odhad je 2,5 %", () => {
  const r = calculateCashCounterfactual([makeDeath("6/1/2022")], 1000, { "2022": 0 }, {
    now: new Date(2023, 5, 1),
  });
  // bez explicitního estimateRate → 2,5 %; dnešek 2023 → CPI(2023) = 100 × 1.025
  assert.ok(Math.abs(r.realValue - 1000 / 1.025) < 1e-6);
});

// ── škálování částky (interaktivní kalkulačka) ───────────────────────────────

test("škálování investice: korunové hodnoty lineární, ROI a počet beze změny", () => {
  const base = { totalInvested: 1000, totalBtc: 0.5, currentValue: 50000, roi: 4900, numberOfDeaths: 1 };
  const s = scaleInvestmentResult(base, 3);
  assert.equal(s.totalInvested, 3000);
  assert.equal(s.totalBtc, 1.5);
  assert.equal(s.currentValue, 150000);
  assert.equal(s.roi, 4900);
  assert.equal(s.numberOfDeaths, 1);
});

test("škálování investice: faktor 1 = identita", () => {
  const base = { totalInvested: 1234, totalBtc: 0.1, currentValue: 9999, roi: 700, numberOfDeaths: 5 };
  assert.deepEqual(scaleInvestmentResult(base, 1), base);
});

test("škálování koruny: nominal/realValue lineární, lossPct a rok beze změny", () => {
  const base = { nominal: 1000, realValue: 800, lossPct: -20, latestYear: 2026 };
  const s = scaleCashResult(base, 2.5);
  assert.equal(s.nominal, 2500);
  assert.equal(s.realValue, 2000);
  assert.equal(s.lossPct, -20);
  assert.equal(s.latestYear, 2026);
});

// ── slovní zlomek ────────────────────────────────────────────────────────────

test("zlomek: 25 % = čtvrtinu (holé slovo)", () => {
  assert.equal(describeLossFraction(25), "čtvrtinu");
});

test("zlomek: 26 % = čtvrtinu (do ±2 p.b. holé)", () => {
  assert.equal(describeLossFraction(26), "čtvrtinu");
});

test("zlomek: 29 % = více než čtvrtinu", () => {
  assert.equal(describeLossFraction(29), "více než čtvrtinu");
});

test("zlomek: 30 % = téměř třetinu", () => {
  assert.equal(describeLossFraction(30), "téměř třetinu");
});

test("zlomek: 20 % = pětinu, 50 % = polovinu", () => {
  assert.equal(describeLossFraction(20), "pětinu");
  assert.equal(describeLossFraction(50), "polovinu");
});

// ── buildPageTitle (title tag ≤60) ───────────────────────────────────────────
test("buildPageTitle: krátký headline dostane suffix", () => {
  assert.equal(
    buildPageTitle("RIP decentralizace"),
    "RIP decentralizace – Bitcoin je mrtvý",
  );
});

test("buildPageTitle: středně dlouhý headline (≤60) bez suffixu", () => {
  const h = "A".repeat(50); // 50 ≤ 60, ale +suffix > 60
  assert.equal(buildPageTitle(h), h);
});

test("buildPageTitle: dlouhý headline se zkrátí na ≤60 s elipsou", () => {
  const out = buildPageTitle("A".repeat(100));
  assert.ok(out.length <= 60, `délka ${out.length} > 60`);
  assert.ok(out.endsWith("…"));
});

test("buildPageTitle: zkrácení respektuje hranici slova", () => {
  const out = buildPageTitle("slovo ".repeat(20).trim()); // mezery po 5 znacích
  assert.ok(out.length <= 60, `délka ${out.length} > 60`);
  assert.ok(out.endsWith("…"));
  assert.ok(!/\s…$/.test(out), "před elipsou nesmí být mezera");
  assert.ok(!out.includes("  "), "žádné dvojité mezery");
});

// ── buildDeathMetaDescription (padding u krátkých citátů) ─────────────────────
test("meta description: krátký citát se doplní kontextem na ≥110 znaků", () => {
  const d = makeDeath("9/8/2020");
  d.person = "Mark Dow";
  d.jobTitle = "Trader";
  d.publicationName = "Twitter";
  d.quote_cs = "Bitcoin je u konce. #RIP";
  const out = buildDeathMetaDescription(d);
  assert.ok(out.length >= 110, `délka ${out.length} < 110`);
  assert.ok(out.length <= 160);
  assert.ok(out.includes("Podívejte se, jak si Bitcoin vedl"));
});

test("meta description: dlouhý citát se NEdoplňuje dvakrát", () => {
  const d = makeDeath("9/8/2020");
  d.quote_cs = "Toto je dostatečně dlouhý citát který sám o sobě přesahuje jedenáct set znaků není potřeba nic dolepovat a už vůbec ne dvakrát dokola.";
  const out = buildDeathMetaDescription(d);
  const occurrences = out.split("Podívejte se, jak si Bitcoin vedl").length - 1;
  assert.equal(occurrences, 0);
});

// ── headlineForTitle (jedinečné titulky) ─────────────────────────────────────
test("headlineForTitle: jedinečný nadpis zůstane, opakovaný a shodný s názvem webu dostane zdroj a rok", () => {
  const d = (date: string, articleTitle: string, publicationName: string): DeathEvent => ({ ...makeDeath(date), articleTitle, publicationName });
  const a = d("05/20/2015", "Smrt Bitcoinu", "Forbes");
  const b = d("05/05/2017", "Smrt Bitcoinu", "CNBC");
  const c = d("01/01/2018", "Jiný nadpis", "WSJ");
  const e = d("02/01/2019", "Bitcoin je mrtvý", "FT");
  const all = [a, b, c, e];
  assert.equal(headlineForTitle(c, all), "Jiný nadpis");
  assert.equal(headlineForTitle(a, all), "Smrt Bitcoinu (Forbes, 2015)");
  assert.equal(headlineForTitle(b, all), "Smrt Bitcoinu (CNBC, 2017)");
  assert.equal(headlineForTitle(e, all), "Bitcoin je mrtvý (FT, 2019)");
});

test("headlineForTitle: dlouhý opakovaný nadpis se zkrátí před závorkou, rozlišení zůstane celé", () => {
  const long = "Proč Bitcoin jako měna selže a co z toho plyne pro investory";
  const a = { ...makeDeath("07/13/2011"), articleTitle: long, publicationName: "The Calculating Investor" };
  const b = { ...makeDeath("08/01/2012"), articleTitle: long, publicationName: "Jiný zdroj" };
  const out = headlineForTitle(a, [a, b]);
  assert.ok(out.length <= 60, `délka ${out.length}`);
  assert.ok(out.endsWith("(The Calculating Investor, 2011)"), out);
  assert.equal(buildPageTitle(out), out);
});

