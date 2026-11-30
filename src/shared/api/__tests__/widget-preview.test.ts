import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { QslateApiClient } from '../client';

const client = new QslateApiClient('http://localhost:8080');
const request = vi.fn<typeof fetch>();
beforeEach(() => {
  request.mockReset();
  vi.stubGlobal('fetch', request);
});
afterEach(() => vi.unstubAllGlobals());

describe.each([
  {
    name: 'preview',
    method: 'POST',
    path: '/widgets/custom/id%2F1/preview',
    call: () => client.previewCustomWidget('id/1', 'prices'),
    response: () =>
      Response.json({ job_id: 'job', status: 'queued' }, { status: 202 }),
  },
  {
    name: 'remove instance',
    method: 'DELETE',
    path: '/dashboards/dashboard/widgets/id%2F1',
    call: () => client.removeDashboardWidget('dashboard', 'id/1'),
    response: () => new Response(null, { status: 204 }),
  },
])('$name', ({ method, path, call, response }) => {
  it('uses the gateway route and handles its response', async () => {
    request.mockResolvedValue(response());
    const result = await call();
    expect(request).toHaveBeenCalledWith(
      'http://localhost:8080/qslate/v1' + path,
      expect.objectContaining({ method })
    );
    if (method === 'POST') {
      expect(result).toEqual({ job_id: 'job', status: 'queued' });
      expect(JSON.parse(String(request.mock.calls[0]?.[1]?.body))).toEqual({
        dataset_id: 'prices',
      });
    }
  });
  it.each([404, 503])('propagates HTTP %i', async (status) => {
    request.mockResolvedValue(
      Response.json(
        { error: { code: 'failed', message: 'Request failed' } },
        { status }
      )
    );
    await expect(call()).rejects.toMatchObject({ statusCode: status });
  });
  it('propagates network failures', async () => {
    request.mockRejectedValue(new TypeError('Network failed'));
    await expect(call()).rejects.toThrow('Network failed');
  });
});
