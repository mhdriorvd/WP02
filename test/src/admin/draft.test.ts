// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BACKUP_INTERVAL_MS, BACKUP_KEY, clearBackup, readBackup, useDraft, writeBackup } from '../../../src/admin/draft';
import { templateContent } from '../../fixtures/content';

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function setup() {
  const content = templateContent();
  const hook = renderHook(() => useDraft({ content, etag: '"v1"' }));
  return { content, hook };
}

describe('useDraft', () => {
  it('is dirty after an edit and clean again when the value is put back', () => {
    const { content, hook } = setup();
    expect(hook.result.current.state.dirty).toBe(false);
    act(() => hook.result.current.set(['hero', 'tagline'], 'Baru'));
    expect(hook.result.current.state.dirty).toBe(true);
    expect(hook.result.current.state.draft.hero.tagline).toBe('Baru');
    act(() => hook.result.current.set(['hero', 'tagline'], content.hero.tagline));
    expect(hook.result.current.state.dirty).toBe(false);
  });

  it('backs the draft up every few seconds while dirty and clears it once saved', () => {
    const { hook } = setup();
    act(() => hook.result.current.set(['hero', 'tagline'], 'Cadangan'));
    expect(localStorage.getItem(BACKUP_KEY)).toBeNull();
    act(() => vi.advanceTimersByTime(BACKUP_INTERVAL_MS));
    expect(readBackup()?.content.hero.tagline).toBe('Cadangan');
    expect(readBackup()?.etag).toBe('"v1"');
    act(() => hook.result.current.markSaved(hook.result.current.state.draft, '"v2"'));
    expect(hook.result.current.state.dirty).toBe(false);
    expect(hook.result.current.state.etag).toBe('"v2"');
    expect(localStorage.getItem(BACKUP_KEY)).toBeNull();
  });

  it('replace keeps the draft unsaved until it is saved', () => {
    const { content, hook } = setup();
    const other = { ...content, hero: { ...content.hero, tagline: 'Dari riwayat' } };
    act(() => hook.result.current.replace(other));
    expect(hook.result.current.state.dirty).toBe(true);
    expect(hook.result.current.state.saved.hero.tagline).toBe(content.hero.tagline);
  });

  it('warns before leaving the page only while there are unsaved changes', () => {
    const { hook } = setup();
    const clean = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);
    act(() => hook.result.current.set(['hero', 'tagline'], 'Belum disimpan'));
    const dirty = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(dirty);
    expect(dirty.defaultPrevented).toBe(true);
  });
});

describe('useDraft with a restored draft and in-flight edits', () => {
  it('opens dirty when a restored draft differs from the saved content', () => {
    const content = templateContent();
    const restored = { ...content, hero: { ...content.hero, tagline: 'Dari cadangan' } };
    const hook = renderHook(() => useDraft({ content, etag: '"v1"', draft: restored }));
    expect(hook.result.current.state.dirty).toBe(true);
    expect(hook.result.current.state.draft.hero.tagline).toBe('Dari cadangan');
  });

  it('keeps edits made while a save was in flight', () => {
    const { hook } = setup();
    act(() => hook.result.current.set(['hero', 'tagline'], 'Dikirim'));
    const sent = hook.result.current.state.draft;
    act(() => hook.result.current.set(['hero', 'tagline'], 'Diketik sesudahnya'));
    act(() => hook.result.current.markSaved(sent, '"v2"', sent));
    expect(hook.result.current.state.draft.hero.tagline).toBe('Diketik sesudahnya');
    expect(hook.result.current.state.saved.hero.tagline).toBe('Dikirim');
    expect(hook.result.current.state.dirty).toBe(true);
    expect(hook.result.current.state.etag).toBe('"v2"');
  });
});

describe('backup storage', () => {
  it('ignores broken JSON and content that does not validate', () => {
    localStorage.setItem(BACKUP_KEY, '{oops');
    expect(readBackup()).toBeNull();
    const bad = templateContent();
    bad.hero.nameLine1 = '';
    writeBackup({ etag: '"v1"', at: '2026-12-11T00:00:00.000Z', content: bad });
    expect(readBackup()).toBeNull();
    clearBackup();
    expect(localStorage.getItem(BACKUP_KEY)).toBeNull();
  });
});
