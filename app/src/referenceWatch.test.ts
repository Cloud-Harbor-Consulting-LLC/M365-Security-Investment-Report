/**
 * The reference data watch: price freshness and the service-plan comparison.
 *
 * The scripts live in scripts/ because CI runs them without installing the app. Their
 * arithmetic is in scripts/lib/reference-watch.mjs, which these tests drive with plain
 * values, so no test touches the network or depends on today's date.
 */
import { describe, expect, it } from 'vitest';
// Plain JavaScript outside the app; allowJs lets the type-checker read it as it is.
import * as watch from '../../scripts/lib/reference-watch.mjs';
import featureMap from '@data/feature-map.json';
import pricelist from '@data/pricelist.json';
import baseline from '../../scripts/reference-watch/service-plan-baseline.json';

const day = (s: string) => new Date(`${s}T00:00:00Z`);

describe('price freshness', () => {
  const entry = (asOf: string | undefined) => ({ skuPartNumber: 'X', $asOf: asOf, $confidence: 'verified' });

  it('measures from the first day of the $asOf month', () => {
    expect(watch.asOfStart('2026-10')?.toISOString()).toBe('2026-10-01T00:00:00.000Z');
  });

  it('passes an entry on its 180th day and fails it on the 181st', () => {
    // 1 October 2026 plus 180 days is 30 March 2027.
    expect(watch.checkPriceFreshness([entry('2026-10')], day('2027-03-30')).stale).toHaveLength(0);
    expect(watch.checkPriceFreshness([entry('2026-10')], day('2027-03-31')).stale).toHaveLength(1);
  });

  it('warns in the 30 days before the limit, and not earlier', () => {
    expect(watch.checkPriceFreshness([entry('2026-10')], day('2027-02-28')).warn).toHaveLength(0);
    expect(watch.checkPriceFreshness([entry('2026-10')], day('2027-03-01')).warn).toHaveLength(1);
  });

  it('treats a missing or malformed $asOf as a failure, never as fresh', () => {
    const r = watch.checkPriceFreshness([entry(undefined), entry('2026-13'), entry('Oct 2026')], day('2026-12-10'));
    expect(r.invalid).toHaveLength(3);
    expect(r.fine).toHaveLength(0);
  });

  it('holds every shipped price to a valid month', () => {
    const r = watch.checkPriceFreshness(pricelist.prices, day('2026-12-10'));
    expect(r.invalid).toEqual([]);
  });
});

describe('service-plan watch', () => {
  const plans = new Set(['ATP_ENTERPRISE', 'AAD_PREMIUM']);
  const csv = [
    '﻿Product_Display_Name,String_Id,GUID,Service_Plan_Name,Service_Plan_Id,Service_Plans_Included_Friendly_Names',
    '"Microsoft 365 E3, test",SPE_E3,g1,ATP_ENTERPRISE,p1,"Defender for Office 365 (Plan 1)"',
    '"Microsoft 365 E3, test",SPE_E3,g1,COPILOT_X,p2,Copilot thing',
    'Office 365 E1,STANDARDPACK,g2,EXCHANGE_S_STANDARD,p3,Exchange',
  ].join('\r\n');

  it('keeps only licences and plans that make a scored control assessable', () => {
    const b = watch.baselineFromCsv(csv, plans);
    expect(b).toEqual({ SPE_E3: { displayName: 'Microsoft 365 E3, test', plans: ['ATP_ENTERPRISE'] } });
  });

  it('reads quoted fields with commas and doubled quotes', () => {
    expect(watch.splitCsvLine('"a, ""b""",c')).toEqual(['a, "b"', 'c']);
  });

  it('refuses a CSV whose columns have changed rather than reporting no change', () => {
    expect(() => watch.baselineFromCsv('Name,Sku\nx,y', plans)).toThrow(/expected columns/);
  });

  it('reports a gain, a loss, a removed licence and a new licence separately', () => {
    const saved = {
      SPE_E3: { displayName: 'E3', plans: ['AAD_PREMIUM'] },
      OLD: { displayName: 'Old', plans: ['ATP_ENTERPRISE'] },
    };
    const current = {
      SPE_E3: { displayName: 'E3', plans: ['ATP_ENTERPRISE'] },
      NEW: { displayName: 'New', plans: ['AAD_PREMIUM'] },
    };
    const d = watch.diffBaselines(saved, current);
    expect(d.gained).toEqual([{ sku: 'SPE_E3', displayName: 'E3', plans: ['ATP_ENTERPRISE'] }]);
    expect(d.lost).toEqual([
      { sku: 'SPE_E3', displayName: 'E3', plans: ['AAD_PREMIUM'] },
      { sku: 'OLD', displayName: 'Old', plans: ['ATP_ENTERPRISE'], removed: true },
    ]);
    expect(d.added).toEqual([{ sku: 'NEW', displayName: 'New', plans: ['AAD_PREMIUM'] }]);
    expect(d.changed).toBe(true);
  });

  it('reports nothing when the lists agree', () => {
    const same = { SPE_E3: { displayName: 'E3', plans: ['ATP_ENTERPRISE'] } };
    expect(watch.diffBaselines(same, same).changed).toBe(false);
  });

  it('keeps the saved baseline in step with the plans feature-map.json names', () => {
    // A plan added to the map without regenerating the baseline would make every licence
    // carrying it look like a Microsoft change. The script refuses that; so does this test.
    expect([...watch.entitlingPlans(featureMap)].sort()).toEqual(baseline.entitlingPlans);
  });

  it('records the July 2026 change the newly entitled flag already knows about', () => {
    // Defender for Office 365 Plan 1 arrived in Microsoft 365 E3 on 1 July 2026. If the
    // baseline ever lost it, the watch would be comparing against the wrong past.
    expect(baseline.licences.SPE_E3.plans).toContain('ATP_ENTERPRISE');
  });
});
