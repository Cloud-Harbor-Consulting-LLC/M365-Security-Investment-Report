/**
 * The arithmetic behind the reference data watch, kept apart from file and network access
 * so the tests can drive it with plain values.
 *
 * Two kinds of reference data go stale without anything in the repository changing:
 *
 * - Prices. Each entry in pricelist.json says when it was last checked ($asOf). A price
 *   nobody has looked at for half a year is still printed in a board pack with the same
 *   confidence as one checked last week. checkPriceFreshness() turns that into a failing
 *   build.
 * - Packaging. Microsoft adds service plans to licences a tenant already holds, and the
 *   newly entitled flag only knows about the changes listed in feature-map.json. A missed
 *   change is a control reported as a gap the tenant has ignored for years. diffBaselines()
 *   finds the additions that matter, so a person can add the dated, sourced entry.
 */

/** Days an entry may go unchecked before the build fails. Agreed 9 December 2026. */
export const STALE_AFTER_DAYS = 180;

/** Days before that point when the check starts warning. */
export const WARN_BEFORE_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The first day of an "$asOf" month, or null when the value is not a YYYY-MM month.
 *
 * Measured from the first of the month, not the end, so an entry is never treated as
 * fresher than it is: "2026-10" could mean 1 October.
 */
export function asOfStart(asOf) {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(asOf ?? ''));
  return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1)) : null;
}

/**
 * Sorts every price entry into stale, warn, invalid or fine.
 *
 * @param {Array<{skuPartNumber: string, $asOf?: string, $confidence?: string}>} prices
 * @param {Date} today
 */
export function checkPriceFreshness(prices, today, staleAfter = STALE_AFTER_DAYS, warnBefore = WARN_BEFORE_DAYS) {
  const result = { stale: [], warn: [], invalid: [], fine: [] };
  for (const entry of prices) {
    const start = asOfStart(entry.$asOf);
    if (!start) {
      result.invalid.push({ sku: entry.skuPartNumber, asOf: entry.$asOf ?? null });
      continue;
    }
    const age = Math.floor((today.getTime() - start.getTime()) / DAY_MS);
    const row = { sku: entry.skuPartNumber, asOf: entry.$asOf, confidence: entry.$confidence, age, due: new Date(start.getTime() + staleAfter * DAY_MS) };
    if (age > staleAfter) result.stale.push(row);
    else if (age > staleAfter - warnBefore) result.warn.push(row);
    else result.fine.push(row);
  }
  return result;
}

/**
 * Every service plan that makes a scored control assessable, read from feature-map.json the
 * way the engine reads it: the per-service defaults, the per-control overrides and the
 * dollarized features.
 */
export function entitlingPlans(featureMap) {
  const plans = new Set();
  const ent = featureMap.controlEntitlements ?? {};
  for (const list of Object.values(ent.serviceDefaults ?? {})) for (const p of list) plans.add(p);
  for (const list of Object.values(ent.controls ?? {})) for (const p of list) plans.add(p);
  for (const f of featureMap.features ?? []) for (const p of f.entitledBy?.servicePlanNames ?? []) plans.add(p);
  return plans;
}

/** Splits one CSV line, honouring double-quoted fields with embedded commas and quotes. */
export function splitCsvLine(line) {
  const out = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { out.push(field); field = ''; }
    else field += c;
  }
  out.push(field);
  return out;
}

/**
 * Reduces Microsoft's licensing CSV to what the watch compares: for each licence
 * (String_Id), the entitling plans it carries, sorted.
 *
 * Only entitling plans are kept. The full CSV holds thousands of rows that change every
 * month (Copilot add-ons, Dynamics, retired plans), and an issue for each would teach
 * everyone to ignore the issues. A licence that carries no entitling plan is left out.
 */
export function baselineFromCsv(csvText, plans) {
  const lines = csvText.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim() !== '');
  const header = splitCsvLine(lines[0]);
  const sku = header.indexOf('String_Id');
  const plan = header.indexOf('Service_Plan_Name');
  const name = header.indexOf('Product_Display_Name');
  if (sku < 0 || plan < 0) {
    throw new Error(`Microsoft's CSV no longer has the expected columns. Header: ${header.join(', ')}`);
  }
  const map = new Map();
  for (const line of lines.slice(1)) {
    const row = splitCsvLine(line);
    const p = row[plan];
    if (!plans.has(p)) continue;
    const key = row[sku];
    if (!map.has(key)) map.set(key, { displayName: row[name], plans: new Set() });
    map.get(key).plans.add(p);
  }
  const licences = {};
  for (const key of [...map.keys()].sort()) {
    const { displayName, plans: set } = map.get(key);
    licences[key] = { displayName, plans: [...set].sort() };
  }
  return licences;
}

/**
 * What changed between the saved baseline and Microsoft's current list.
 *
 * Gains are the point: a licence that now carries an entitling plan it did not carry
 * before is a candidate packagingChanges entry. Losses are reported too, because a plan
 * removed from a licence makes the map overstate what that licence buys. A licence that
 * appears for the first time is listed separately: it is a new product, not a change to
 * one a tenant already holds.
 */
export function diffBaselines(saved, current) {
  const gained = [];
  const lost = [];
  const added = [];
  for (const [sku, now] of Object.entries(current)) {
    const before = saved[sku];
    if (!before) {
      added.push({ sku, displayName: now.displayName, plans: now.plans });
      continue;
    }
    const was = new Set(before.plans);
    const is = new Set(now.plans);
    const plus = now.plans.filter((p) => !was.has(p));
    const minus = before.plans.filter((p) => !is.has(p));
    if (plus.length) gained.push({ sku, displayName: now.displayName, plans: plus });
    if (minus.length) lost.push({ sku, displayName: now.displayName, plans: minus });
  }
  for (const [sku, before] of Object.entries(saved)) {
    if (!current[sku]) lost.push({ sku, displayName: before.displayName, plans: before.plans, removed: true });
  }
  return { gained, lost, added, changed: gained.length + lost.length + added.length > 0 };
}
