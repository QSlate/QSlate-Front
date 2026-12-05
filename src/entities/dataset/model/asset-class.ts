import type { RunDataset } from './run-dataset';

/** Market a dataset belongs to; `custom` for the user's own uploads. */
export type AssetClass = 'crypto' | 'equity' | 'forex' | 'custom';

export const ASSET_CLASSES: readonly AssetClass[] = [
  'crypto',
  'equity',
  'forex',
  'custom',
];

export const ASSET_CLASS_LABELS: Readonly<Record<AssetClass, string>> = {
  crypto: 'Crypto',
  equity: 'Actions',
  forex: 'Forex',
  custom: 'Mes données',
};

/** Currencies quoted on forex markets. */
const FIAT = new Set([
  'AUD',
  'CAD',
  'CHF',
  'CNY',
  'EUR',
  'GBP',
  'HKD',
  'JPY',
  'NOK',
  'NZD',
  'SEK',
  'SGD',
  'USD',
]);

/**
 * Asset class read from the symbol, as Market Data does not send one: a
 * pair of two currencies is forex, any other pair (`BTC/USDT`) is crypto,
 * a single ticker (`AAPL`) is an equity.
 */
export function assetClassOf(
  dataset: Pick<RunDataset, 'symbol' | 'source'>
): AssetClass {
  if (dataset.source === 'custom') return 'custom';
  const pair = (dataset.symbol.split('@')[0] ?? '').toUpperCase().split('/');
  if (pair.length !== 2) return 'equity';
  return pair.every((currency) => FIAT.has(currency)) ? 'forex' : 'crypto';
}
