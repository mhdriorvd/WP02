// @vitest-environment jsdom
import { it, expect } from 'vitest';
import { applyTheme } from '../../src/lib/theme';

it('applies the accent preset and grain toggle', () => {
  const el = document.createElement('div');
  applyTheme({ accent: 'steel', grain: false }, el);
  expect(el.style.getPropertyValue('--accent')).toBe('#7FA7C9');
  expect(el.dataset.grain).toBe('off');
  applyTheme({ accent: 'tungsten', grain: true }, el);
  expect(el.style.getPropertyValue('--accent')).toBe('#E8A33D');
  expect(el.dataset.grain).toBe('on');
});
