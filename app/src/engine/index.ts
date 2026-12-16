import { NO_CLICK_PATHS, type ClickPaths } from './clickPaths';
import type { OrganizationData, Snapshot } from '@/model/snapshot';
import type { Config, PriceList, SkuCatalog } from '@/model/reference';
import { resolveInventory, type InventoryRow } from './inventory';
import { measureRealization, measureSpend, type Realization, type Spend } from './spend';
import { applyOverrides, hasOverrides, NO_OVERRIDES, type Overrides } from './overrides';
import { measureSeatWaste, type SeatWaste } from './waste';
import { analyzeFeatures, type FeatureAnalysis, type FeatureMap } from './features';
import { analyzeRisk, buildRoadmap, estimateHeadcount, type RiskAnalysis, type RiskModel, type RoadmapStep } from './risk';

export * from './inventory';
export * from './spend';
export * from './overrides';
export * from './waste';
export * from './features';
export * from './risk';
export * from './session';
export * from './csv';
export * from './export';
// Deliberately NOT re-exported here: ./standalone. It carries the placeholder tokens
// the one-file template is built around, and anything importing the engine barrel would
// compile those tokens into its own bundle -- including the one-file report itself,
// whose own substitution would then rewrite its own JavaScript. Import it by path.


export interface CollectorSummary {
  name: string;
  available: boolean;
  degraded: boolean;
  reason: string;
}

export interface ReportModel {
  schemaVersion: string;
  generatedAt: string;
  tenant: OrganizationData;
  config: Config;
  inventory: InventoryRow[];
  spend: Spend;
  seatWaste: SeatWaste;
  features: FeatureAnalysis;
  risk: RiskAnalysis;
  roadmap: RoadmapStep[];
  realization: Realization;
  provenance: {
    source: string;
    snapshotCollected: string;
    collectors: CollectorSummary[];
    extraScopes: string[];
    extraWriteScopes: string[];
  };
}

/**
 * The moment the tenant was read, for anything measured as "how long ago".
 *
 * The collector's own timestamp first, since that is when the sign-in data was actually
 * read, then the snapshot's. The wall clock is only a last resort for a file missing both,
 * because a report must say the same thing whenever it is opened.
 */
function collectionTime(...stamps: Array<string | null | undefined>): number {
  for (const stamp of stamps) {
    const ms = stamp ? Date.parse(stamp) : Number.NaN;
    if (Number.isFinite(ms)) return ms;
  }
  return Date.now();
}

export interface AnalyzeInput {
  snapshot: Snapshot;
  config: Config;
  catalog: SkuCatalog;
  priceList: PriceList;
  featureMap: FeatureMap;
  riskModel: RiskModel;
  /** Portal navigation for roadmap steps. Optional: without it, steps keep Microsoft's own link. */
  clickPaths?: ClickPaths;
  /** Prices the user supplied. Layered over the shipped table, never into it. */
  overrides?: Overrides;
}

/**
 * Snapshot + reference data + config → report model.
 *
 * Pure: no network, no clock beyond a single generatedAt stamp, no I/O. That is what
 * makes it safe to re-run on every keystroke when a price is overridden, and what lets
 * the fixture tests be genuine end-to-end coverage.
 */
export function analyze({
  snapshot,
  config,
  catalog,
  priceList,
  featureMap,
  riskModel,
  clickPaths = NO_CLICK_PATHS,
  overrides = NO_OVERRIDES,
}: AnalyzeInput): ReportModel {
  const skuCollector = snapshot.Collectors.subscribedSkus;
  if (!skuCollector.Available || !skuCollector.Data) {
    throw new Error(
      `Cannot analyse: the subscribed SKU collection is unavailable. ${skuCollector.Reason ?? ''}`.trim(),
    );
  }

  const orgCollector = snapshot.Collectors.organization;
  const tenant: OrganizationData =
    orgCollector.Available && orgCollector.Data
      ? orgCollector.Data
      : {
          TenantId: snapshot.Context.TenantId,
          DisplayName: 'Unknown tenant',
          CountryLetterCode: null,
          CreatedDateTime: null,
          VerifiedDomains: [],
          DefaultDomain: null,
        };

  // Overrides produce a derived price list rather than mutating the shipped one, so the
  // whole downstream calculation is unchanged and resetting is just discarding them.
  const effectivePriceList = applyOverrides(priceList, overrides);
  const overriddenPartNumbers = new Set(Object.keys(overrides.prices));

  const effectiveConfig: Config = hasOverrides(overrides)
    ? { ...config, pricing: { ...config.pricing, basis: 'CustomNegotiated' } }
    : config;

  const inventory = resolveInventory(
    skuCollector.Data,
    effectiveConfig,
    catalog,
    effectivePriceList,
    overriddenPartNumbers,
  );
  const spend = measureSpend(inventory, effectiveConfig, effectivePriceList, overrides);

  // Users are absent from snapshots taken before this collector existed, which must
  // degrade the waste analysis rather than break the whole report.
  const userCollector = snapshot.Collectors.users;
  const usageCollector = snapshot.Collectors.appUsage;
  const seatWaste = measureSeatWaste({
    users: userCollector?.Data ?? null,
    usersAvailable: Boolean(userCollector?.Available && userCollector.Data),
    usersReason:
      userCollector?.Reason ??
      (userCollector ? null : 'This snapshot was collected before user data was gathered.'),
    // A degraded user collection means sign-in activity was refused, which is exactly
    // the Entra ID P1 case.
    signInActivityAvailable: Boolean(userCollector?.Available && !userCollector.Degraded),
    inventory,
    config: effectiveConfig,
    unassignedSeats: spend.seatsUnassigned,
    unassignedCost: spend.unassignedSeatCost,
    unassignedSeatsPriced: spend.unassignedSeatsPriced,
    unassignedSeatsUnpriced: spend.unassignedSeatsUnpriced,
    asOf: collectionTime(userCollector?.CollectedAt, snapshot.GeneratedAt),
    appUsage: {
      available: Boolean(usageCollector?.Available && usageCollector.Data),
      reason:
        usageCollector?.Reason ??
        (usageCollector ? null : 'This snapshot was collected before Microsoft 365 apps usage was read.'),
      data: usageCollector?.Data ?? null,
    },
    desktopApps: featureMap.desktopApps ?? null,
    packagingChanges: featureMap.packagingChanges?.changes ?? [],
  });

  const scoreCollector = snapshot.Collectors.secureScore;
  const features = analyzeFeatures({
    // When the licences were read, since a packaging change is recent relative to that.
    asOf: collectionTime(snapshot.Collectors.subscribedSkus?.CollectedAt, snapshot.GeneratedAt),
    featureMap,
    inventory,
    priceList: effectivePriceList,
    catalog,
    seatsConsumed: spend.seatsConsumed,
    secureScore: scoreCollector?.Data ?? null,
    secureScoreAvailable: Boolean(scoreCollector?.Available && scoreCollector.Data),
    secureScoreReason:
      scoreCollector?.Reason ??
      (scoreCollector ? null : 'This snapshot was collected before Secure Score was gathered.'),
  });

  // Optional collectors are absent from older snapshots, and an explicitly-undefined
  // entry still shows up in Object.values.
  const collectors: CollectorSummary[] = Object.values(snapshot.Collectors)
    .filter((c): c is NonNullable<typeof c> => Boolean(c))
    .map((c) => ({
    name: c.Name,
    available: c.Available,
    degraded: c.Degraded,
    reason: c.Reason ?? (c.Available ? 'Collected without error.' : 'Unavailable.'),
  }));

  // Threat tags come from the Secure Score profiles, so risk covers every scored control
  // rather than the handful the feature map curates.
  const threatsByControl = new Map<string, string[]>(
    (scoreCollector?.Data?.ControlProfiles ?? []).map((p) => [p.ControlName, p.Threats ?? []]),
  );
  const { analysis: risk, byControl } = analyzeRisk({
    riskModel,
    rows: features.rows,
    threatsByControl,
    // A user list from a degraded collection is still complete; only sign-in times are missing.
    headcount: estimateHeadcount(userCollector?.Available ? (userCollector.Data ?? null) : null, inventory),
  });
  const roadmap = buildRoadmap(features.rows, byControl, clickPaths);

  return {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    tenant,
    config: effectiveConfig,
    inventory,
    spend,
    seatWaste,
    features,
    risk,
    roadmap,
    realization: measureRealization(spend, effectiveConfig, features.featureRealization),
    provenance: {
      source: snapshot.Source,
      snapshotCollected: snapshot.GeneratedAt,
      collectors,
      extraScopes: snapshot.ScopeAssessment?.ExtraScopes ?? [],
      extraWriteScopes: snapshot.ScopeAssessment?.ExtraWriteScopes ?? [],
    },
  };
}
