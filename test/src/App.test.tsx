// @vitest-environment jsdom
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { App, resetContentRequestForTests } from '../../src/App';
import { uiText } from '../../src/lib/uiText';
import { seedContent } from '../fixtures/content';

const text = uiText('id');

beforeEach(() => {
  resetContentRequestForTests();
  window.history.pushState({}, '', '/');
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('App shell', () => {
  it('renders the page immediately from inline content', () => {
    render(<App initialContent={seedContent()} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Raka');
    expect(screen.queryByText(text.loading)).toBeNull();
  });

  it('shows loading, then the page, when content comes from the network', async () => {
    const seed = JSON.stringify(seedContent());
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(seed, { status: 200 })));
    render(<App />);
    expect(screen.getByRole('status').textContent).toBe(text.loading);
    expect((await screen.findByRole('heading', { level: 1 })).textContent).toContain('Raka');
  });

  it('shows the error message when content cannot be loaded', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('x', { status: 500 })));
    render(<App />);
    expect((await screen.findByRole('alert')).textContent).toBe(text.loadError);
  });

  it('renders the admin placeholder on /admin instead of the public page', () => {
    window.history.pushState({}, '', '/admin');
    const { container } = render(<App initialContent={seedContent()} />);
    expect(within(container).getByText(text.adminPlaceholder)).toBeTruthy();
    expect(container.querySelector('#home')).toBeNull();
  });

  it('applies the accent from content', () => {
    const c = seedContent();
    c.theme.accent = 'steel';
    render(<App initialContent={c} />);
    expect(document.body.style.getPropertyValue('--accent')).toBe('#7FA7C9');
  });
});
