// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AdminApp from '../../../src/admin/AdminApp';
import { T } from '../../../src/admin/text';

type Handler = (init?: RequestInit) => Response;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function stubApi(routes: Record<string, Handler>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.pathname : input.url;
    const handler = routes[url];
    return handler ? handler(init) : json({ error: 'tidak ada' }, 404);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('AdminApp', () => {
  it('names the missing config without showing any value', async () => {
    stubApi({
      '/api/cms/status': () =>
        json({ writable: false, authenticated: false, supportContact: '', missingConfig: ['CMS_PASSCODE', 'SESSION_SECRET'] }),
    });
    render(<AdminApp />);
    expect(await screen.findByRole('heading', { name: T.notConfiguredTitle })).toBeTruthy();
    expect(screen.getByText('CMS_PASSCODE')).toBeTruthy();
    expect(screen.getByText('SESSION_SECRET')).toBeTruthy();
    expect(screen.queryByLabelText(T.passcode)).toBeNull();
  });

  it('shows the server message when the passcode is wrong', async () => {
    stubApi({
      '/api/cms/status': () => json({ writable: true, authenticated: false, supportContact: '' }),
      '/api/cms/auth': () => json({ error: 'Wrong passcode.' }, 401),
    });
    render(<AdminApp />);
    fireEvent.change(await screen.findByLabelText(T.passcode), { target: { value: 'keliru' } });
    fireEvent.click(screen.getByRole('button', { name: T.loginButton }));
    expect((await screen.findByRole('alert')).textContent).toBe('Wrong passcode.');
  });

  it('points to the installer when no support contact is set', async () => {
    stubApi({ '/api/cms/status': () => json({ writable: true, authenticated: false, supportContact: '' }) });
    render(<AdminApp />);
    expect(await screen.findByText(T.forgotGeneric)).toBeTruthy();
  });

  it('names the support contact when one is set', async () => {
    stubApi({ '/api/cms/status': () => json({ writable: true, authenticated: false, supportContact: 'WA 0812 0000 0000' }) });
    render(<AdminApp />);
    expect(await screen.findByText(T.forgotWithContact('WA 0812 0000 0000'))).toBeTruthy();
  });

  it('toggles the passcode between hidden and shown', async () => {
    stubApi({ '/api/cms/status': () => json({ writable: true, authenticated: false, supportContact: '' }) });
    render(<AdminApp />);
    const input = (await screen.findByLabelText(T.passcode)) as HTMLInputElement;
    expect(input.type).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: T.showPasscode }));
    expect(input.type).toBe('text');
  });
});
