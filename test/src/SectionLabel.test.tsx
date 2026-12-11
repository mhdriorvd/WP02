// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { SectionLabel } from '../../src/components/SectionLabel';
import { SiteProvider } from '../../src/components/SiteContext';
import { templateContent } from '../fixtures/content';

const config = { imageBaseUrl: '', templateVersion: 'test', supportContact: '' };

function renderLabel() {
  return render(
    <SiteProvider content={templateContent()} config={config}>
      <SectionLabel id="work" label="Karya" />
    </SiteProvider>,
  );
}

/** Teks yang sampai ke pembaca layar: tanpa isi elemen `aria-hidden`. */
function spokenText(root: Element): string {
  const clone = root.cloneNode(true) as Element;
  clone.querySelectorAll('[aria-hidden="true"]').forEach((el) => el.remove());
  return clone.textContent ?? '';
}

afterEach(cleanup);

describe('SectionLabel', () => {
  it('reads the chapter number once, as plain text', () => {
    const { container } = renderLabel();
    expect(spokenText(container.firstElementChild!)).toBe('03 / 06Karya');
  });

  it('draws each digit of the current chapter as a hidden 0–9 column resting on its digit', () => {
    const { container } = renderLabel();
    const columns = container.querySelectorAll<HTMLElement>('[data-odometer]');
    expect(columns).toHaveLength(2);
    expect([...columns].map((c) => c.dataset.odometer)).toEqual(['0', '3']);
    for (const column of columns) {
      expect(column.closest('[aria-hidden="true"]')).not.toBeNull();
      expect(column.children).toHaveLength(10);
    }
  });
});
