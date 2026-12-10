/**
 * Fails the build when a price in the shipped table has gone unchecked for too long.
 *
 * Every entry in pricelist.json carries $asOf, the month it was last checked. Microsoft
 * changes prices without notice to anyone outside its partner channel, and the July 2026
 * increase moved most of the table at once. A stale price is printed in a board pack with
 * the same confidence as a fresh one, so the age has to be policed somewhere other than
 * memory.
 *
 * An entry fails 180 days after the first day of its $asOf month, and warns for the 30 days
 * before that. This check depends on today's date, so it can fail on a commit that did not
 * touch the price table. That is the intent: the fix is to re-check the named entries and
 * move their $asOf forward, never to raise the threshold.
 *
 *   node scripts/check-price-freshness.mjs
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { checkPriceFreshness, STALE_AFTER_DAYS, WARN_BEFORE_DAYS } from './lib/reference-watch.mjs';

const root = resolve(import.meta.dirname, '..');
const list = JSON.parse(
  readFileSync(join(root, 'src/CloudHarbor.M365SecurityInvestment/Data/pricelist.json'), 'utf8'),
);

const today = new Date();
const { stale, warn, invalid, fine } = checkPriceFreshness(list.prices, today);
const day = (d) => d.toISOString().slice(0, 10);

// GitHub renders ::warning:: lines as annotations on the run. Elsewhere they are plain text.
for (const w of warn) {
  console.log(
    `::warning::Price for ${w.sku} ($asOf ${w.asOf}) goes stale on ${day(w.due)}. Re-check it against its $source.`,
  );
}

if (stale.length || invalid.length) {
  console.error('Price freshness: FAILED');
  for (const s of stale) {
    console.error(`  ${s.sku}: $asOf ${s.asOf} (${s.confidence}), ${s.age} days old, limit ${STALE_AFTER_DAYS}`);
  }
  for (const i of invalid) {
    console.error(`  ${i.sku}: $asOf ${JSON.stringify(i.asOf)} is not a YYYY-MM month`);
  }
  console.error(
    '\n  Re-check each entry against its $source (or a better one), then set $asOf to the month\n' +
      '  you checked it. If the price changed, record the new figure and say so in CHANGELOG.\n' +
      '  If no public price can be found any more, lower $confidence and say why in $note.',
  );
  process.exit(1);
}

console.log(
  `Price freshness: all ${fine.length + warn.length} entries checked within ${STALE_AFTER_DAYS} days` +
    (warn.length ? ` (${warn.length} within ${WARN_BEFORE_DAYS} days of the limit)` : ''),
);
