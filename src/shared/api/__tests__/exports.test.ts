import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { QslateApiClient } from '../client';

const client = new QslateApiClient('http://gateway');
const request = vi.fn<typeof fetch>();
const signal = new AbortController().signal;
const job = {
  job_id: 'j',
  status: 'queued',
  download_url: null,
  expires_at: null,
};
const csv = () => client.getBacktestTradesCsv('a/b', signal);
const pdf = () => client.createBacktestPdf('a/b', signal);
const status = () => client.getExportJob('j/1', signal);
beforeEach(() => {
  request.mockReset();
  vi.stubGlobal('fetch', request);
  client.setTokenProvider(() => 'session');
});
afterEach(() => vi.unstubAllGlobals());

describe('backtest export API', () => {
  it('reads the CSV as a file with an authenticated GET', async () => {
    request.mockResolvedValue(
      new Response('id,pnl\r\n', {
        headers: { 'Content-Type': 'text/csv;charset=utf-8' },
      })
    );
    expect(await (await csv()).text()).toBe('id,pnl\r\n');
    const [url, options] = request.mock.calls[0];
    expect(url).toBe(
      'http://gateway/qslate/v1/exports/backtest/a%2Fb/trades.csv'
    );
    expect(new Headers(options?.headers).get('Authorization')).toBe(
      'Bearer session'
    );
    expect(options).toMatchObject({
      credentials: 'include',
      signal,
      cache: 'no-store',
    });
  });
  it('rejects a successful response containing an HTML or JSON error page', async () => {
    request.mockResolvedValue(Response.json({ error: 'not a file' }));
    await expect(csv()).rejects.toThrow(/CSV/);
  });
  it('enqueues a job without a body and reuses its idempotency key after token refresh', async () => {
    request
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(Response.json({ access_token: 'new-session' }))
      .mockResolvedValueOnce(Response.json(job, { status: 202 }));
    expect(await pdf()).toEqual(job);
    const [url, options] = request.mock.calls[0];
    expect(url).toBe('http://gateway/qslate/v1/exports/backtest/a%2Fb/pdf');
    expect(options).toMatchObject({
      method: 'POST',
      credentials: 'include',
      signal,
    });
    expect(options?.body).toBeUndefined();
    const key = new Headers(options?.headers).get('Idempotency-Key');
    expect(key).toMatch(/^.{16,128}$/);
    const headers = new Headers(request.mock.calls[2][1]?.headers);
    expect(headers.get('Idempotency-Key')).toBe(key);
    expect(headers.get('Authorization')).toBe('Bearer new-session');
  });
  it('preserves the CSV route error after a successful refresh', async () => {
    const unauthorized = vi.fn();
    client.setUnauthorizedHandler(unauthorized);
    request
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(Response.json({ access_token: 'new-session' }))
      .mockResolvedValueOnce(new Response(null, { status: 404 }));
    await expect(csv()).rejects.toMatchObject({ statusCode: 404 });
    expect(unauthorized).not.toHaveBeenCalled();
  });
  it('gets fresh status for the encoded export job', async () => {
    request.mockResolvedValue(Response.json(job));
    expect(await status()).toEqual(job);
    expect(request).toHaveBeenCalledWith(
      'http://gateway/qslate/v1/exports/jobs/j%2F1',
      expect.objectContaining({ method: 'GET', cache: 'no-store', signal })
    );
  });
  describe.each([
    ['CSV', csv],
    ['PDF', pdf],
    ['status', status],
  ] as const)('%s failures', (_name, send) => {
    it.each([403, 503])('propagates HTTP %s', async (code) => {
      request.mockResolvedValue(
        Response.json(
          { error: { code: 'failure', message: 'Export failed' } },
          { status: code }
        )
      );
      await expect(send()).rejects.toMatchObject({
        statusCode: code,
        code: 'failure',
      });
    });
    it('propagates a network failure', async () => {
      request.mockRejectedValue(new TypeError('offline'));
      await expect(send()).rejects.toThrow('offline');
    });
  });
});
