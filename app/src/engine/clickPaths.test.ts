/**
 * Click-paths: portal navigation for each roadmap gap.
 *
 * The data is hand-curated from Microsoft Learn, so most of these tests guard the file
 * itself: every path names a control the tool knows, cites the Learn page it came from,
 * and never carries a link nobody found. The rest guard the wiring: a path reaches the
 * roadmap, the control table's link and the CSV, and a good Microsoft link is not replaced.
 */
import { describe, expect, it } from 'vitest';

import premiumSnapshot from '@fixtures/premium-snapshot.json';
import clickPathsJson from '@data/click-paths.json';

import { analyze } from './index';
import { exportSections } from './export';
import { bestActionUrl, clickPathFor, clickPathIndex, describeClickPath, type ClickPath } from './clickPaths';
import { catalog, clickPaths, cloneConfig, featureMap, listPriceList, riskModel } from '@/data/reference';
import { parseSnapshot } from '@/model/snapshot';

const run = (withPaths: boolean) => {
  const parsed = parseSnapshot(premiumSnapshot);
  if (!parsed.ok) throw new Error(parsed.reason);
  return analyze({
    snapshot: parsed.snapshot,
    config: cloneConfig(),
    catalog,
    priceList: listPriceList,
    featureMap,
    riskModel,
    ...(withPaths ? { clickPaths } : {}),
  });
};

const sample: ClickPath = {
  portal: 'Microsoft Defender portal',
  steps: ['Email & collaboration', 'Policies & rules'],
  setting: 'Turn it on',
  deepLink: 'https://security.microsoft.com/safelinksv2',
  learnUrl: 'https://learn.microsoft.com/defender-office-365/safe-links-policies-configure',
  learnUpdated: '2026-12-05',
  confidence: 'documented',
};

describe('the shipped click-path data', () => {
  const entries = Object.entries(clickPaths.paths);

  it('covers the 18 gaps chosen for v1.2 (mail forwarding has two Secure Score ids)', () => {
    expect(entries).toHaveLength(19);
  });

  it('only names controls the entitlement map knows, so none is silently never shown', () => {
    const known = new Set(
      Object.keys(featureMap.controlEntitlements?.controls ?? {}).map((c) => c.toLowerCase()),
    );
    for (const f of featureMap.features)
      for (const e of f.evidence) if (e.controlName) known.add(e.controlName.toLowerCase());
    const unknown = entries.map(([id]) => id).filter((id) => !known.has(id.toLowerCase()));
    expect(unknown).toEqual([]);
  });

  it('has no two keys that differ only by case', () => {
    const lower = entries.map(([id]) => id.toLowerCase());
    expect(new Set(lower).size).toBe(lower.length);
  });

  it.each(entries)('%s cites a dated Learn page and a known confidence', (_id, p) => {
    expect(p.portal.trim()).not.toBe('');
    expect(p.steps.length).toBeGreaterThan(0);
    expect(p.setting.trim()).not.toBe('');
    expect(p.learnUrl).toMatch(/^https:\/\/learn\.microsoft\.com\//);
    expect(p.learnUpdated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(['documented', 'assembled', 'partial']).toContain(p.confidence);
  });

  it.each(entries)('%s only deep-links to a Microsoft portal', (_id, p) => {
    if (p.deepLink !== null)
      expect(p.deepLink).toMatch(/^https:\/\/(security|purview|entra|admin)\.microsoft\.com\//);
  });

  it('keeps its documentation keys out of the runtime data', () => {
    expect((clickPathsJson as Record<string, unknown>)['$comment']).toBeTypeOf('string');
    expect(clickPaths).not.toHaveProperty('$comment');
  });
});

describe('looking a path up', () => {
  const index = clickPathIndex(clickPaths);

  it('ignores case, because Secure Score ids are not consistently cased', () => {
    expect(clickPathFor(index, 'MDO_SafeLinksForOfficeApps')).not.toBeNull();
    expect(clickPathFor(index, 'mdo_safelinksforofficeapps')).toBe(
      clickPathFor(index, 'MDO_SafeLinksForOfficeApps'),
    );
  });

  it('returns null for a control with no path', () => {
    expect(clickPathFor(index, 'NotARealControl')).toBeNull();
  });

  it('reads as one line for a spreadsheet', () => {
    expect(describeClickPath(sample)).toBe(
      'Microsoft Defender portal > Email & collaboration > Policies & rules: Turn it on',
    );
  });
});

describe('choosing the link', () => {
  it("replaces Microsoft's link when it only opens the Secure Score page", () => {
    expect(bestActionUrl('https://security.microsoft.com/securescore', sample)).toBe(sample.deepLink);
  });

  it('fills in a missing link', () => {
    expect(bestActionUrl(null, sample)).toBe(sample.deepLink);
  });

  it('keeps a specific Microsoft link, which is better than ours', () => {
    const good = 'https://entra.microsoft.com/#view/Microsoft_AAD_ConditionalAccess';
    expect(bestActionUrl(good, sample)).toBe(good);
  });

  it('never invents a link when the path has none', () => {
    expect(
      bestActionUrl('https://security.microsoft.com/securescore', {
        ...sample,
        deepLink: null,
      }),
    ).toBe('https://security.microsoft.com/securescore');
    expect(bestActionUrl(null, null)).toBeNull();
  });
});

describe('the roadmap with click-paths', () => {
  const withPaths = run(true);
  const without = run(false);

  it('attaches a path to the steps it covers', () => {
    const covered = withPaths.roadmap.filter((s) => s.clickPath !== null).map((s) => s.controlName);
    expect(covered.length).toBeGreaterThan(0);
    expect(covered).toContain('BlockLegacyAuthentication');
  });

  it('changes nothing but the path and the link: order and figures are untouched', () => {
    const strip = (m: typeof withPaths) => m.roadmap.map(({ clickPath: _c, actionUrl: _a, ...rest }) => rest);
    expect(strip(withPaths)).toEqual(strip(without));
  });

  it('works without the data, so an older caller still runs', () => {
    expect(without.roadmap.every((s) => s.clickPath === null)).toBe(true);
  });

  it('puts the route in the CSV, the copy that gets forwarded', () => {
    const section = exportSections(withPaths).find((s) => s.id === 'roadmap')!;
    const csv = section.csv();
    expect(csv.split(/\r?\n/)[0]).toContain('Where to do it');
    expect(csv).toContain('Microsoft Entra admin center > Entra ID > Conditional Access');
  });
});
