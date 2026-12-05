import type { RunDataset } from './run-dataset';

/** Query parameters naming a dataset in a link: `?symbol=BTC-USDT&tf=1h`. */
export interface DatasetUrlParams {
  readonly symbol: string;
  /** Resolution, null for datasets without one (custom uploads). */
  readonly tf: string | null;
}

export const SYMBOL_URL_PARAM = 'symbol';
export const TIMEFRAME_URL_PARAM = 'tf';

/** `BTC/USDT@1h` → `BTC-USDT`; `custom:<id>` stays as is. */
function urlSymbol(symbol: string): string {
  return (symbol.split('@')[0] ?? symbol).replace('/', '-');
}

export function datasetUrlParams(dataset: RunDataset): DatasetUrlParams {
  return { symbol: urlSymbol(dataset.symbol), tf: dataset.resolution };
}

/**
 * Dataset named by link parameters, case ignored. Without `tf`, the first
 * dataset of the symbol (public catalogue first). Null when none matches.
 */
export function findDatasetByUrl(
  datasets: readonly RunDataset[],
  params: { readonly symbol: string | null; readonly tf: string | null }
): RunDataset | null {
  if (!params.symbol) return null;
  const symbol = params.symbol.toUpperCase();
  return (
    datasets.find(
      (dataset) =>
        urlSymbol(dataset.symbol).toUpperCase() === symbol &&
        (params.tf === null || dataset.resolution === params.tf)
    ) ?? null
  );
}
