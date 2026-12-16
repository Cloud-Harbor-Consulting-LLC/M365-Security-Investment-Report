/**
 * Where in the admin portals a roadmap step is done.
 *
 * Microsoft's control profile already carries remediation text and an actionUrl, but the
 * actionUrl is often just the Secure Score page. A click-path adds the navigation: which
 * portal, which menus, and which setting. The data lives in click-paths.json beside the
 * other reference files, keyed by Secure Score control id.
 */

export type ClickPathConfidence = 'documented' | 'assembled' | 'partial';

export interface ClickPath {
  portal: string;
  /** Menu names in order, as Microsoft Learn words them. */
  steps: string[];
  /** What to set once there. */
  setting: string;
  /** A direct link Learn gives, or null. Never invented. */
  deepLink: string | null;
  learnUrl: string;
  /** The Learn page's own update date, YYYY-MM-DD. */
  learnUpdated: string;
  /**
   * documented: Learn states the path. assembled: put together from more than one Learn
   * page. partial: Learn states only part of it.
   */
  confidence: ClickPathConfidence;
}

export interface ClickPaths {
  schemaVersion: number;
  /** Month the paths were last checked against Learn, YYYY-MM. */
  asOf: string;
  paths: Record<string, ClickPath>;
}

export const NO_CLICK_PATHS: ClickPaths = {
  schemaVersion: 1,
  asOf: '',
  paths: {},
};

/**
 * Secure Score control ids are not consistently cased between tenants and over time
 * (MDO_SafeLinksForOfficeApps and mdo_safelinksforOfficeApps are the same control), so the
 * lookup ignores case.
 */
export function clickPathIndex(data: ClickPaths): Map<string, ClickPath> {
  return new Map(Object.entries(data.paths).map(([id, path]) => [id.toLowerCase(), path]));
}

export function clickPathFor(index: Map<string, ClickPath>, controlName: string): ClickPath | null {
  return index.get(controlName.toLowerCase()) ?? null;
}

/** One line for CSV and plain text: "Portal > Menu > Menu: setting". */
export function describeClickPath(path: ClickPath): string {
  return `${[path.portal, ...path.steps].join(' > ')}: ${path.setting}`;
}

/**
 * Microsoft's actionUrl, unless it only opens the Secure Score page and the click-path has
 * a real deep link. A good Microsoft link is kept.
 */
export function bestActionUrl(actionUrl: string | null, path: ClickPath | null): string | null {
  if (path?.deepLink && (!actionUrl || /\/securescore\b/i.test(actionUrl))) return path.deepLink;
  return actionUrl;
}
