import { apiClient, ApiError } from '@/shared/api';

const COLUMNS = [
  'id',
  'side',
  'entry_date',
  'exit_date',
  'entry_price',
  'exit_price',
  'size_usd',
  'leverage',
  'pnl_usd',
  'pnl_pct',
  'fee_usd',
  'exit_reason',
] as const;

function csvCell(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'number') return String(value);
  if (typeof value !== 'string') throw new Error('Valeur de trade illisible.');
  // Keep signed decimal values numeric, and spreadsheet formulas literal.
  const text =
    /^\s*[=+@-]|^[\t\r\n]/.test(value) && !/^[+-]?\d+(\.\d+)?$/.test(value)
      ? "'" + value
      : value;
  return /[",\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
}

export async function tradesCsv(
  id: string,
  signal: AbortSignal
): Promise<Blob> {
  try {
    return await apiClient.getBacktestTradesCsv(id, signal);
  } catch (error) {
    // The current gateway serves trade pages but has no CSV export route.
    if (!(error instanceof ApiError && error.statusCode === 404)) throw error;
  }

  const parts = [COLUMNS.join(',') + '\r\n'];
  const seen = new Set<string>();
  let cursor: string | undefined;
  do {
    signal.throwIfAborted();
    const page = await apiClient.getBacktestTrades<Record<string, unknown>>(
      id,
      {
        limit: 1000,
        signal,
        ...(cursor ? { cursor } : {}),
      }
    );
    for (const trade of page.items) {
      parts.push(COLUMNS.map((key) => csvCell(trade[key])).join(',') + '\r\n');
    }
    cursor = page.next_cursor;
    if (cursor && seen.has(cursor))
      throw new Error('Pagination des trades interrompue.');
    if (cursor) seen.add(cursor);
  } while (cursor);
  return new Blob(parts, { type: 'text/csv;charset=utf-8' });
}
