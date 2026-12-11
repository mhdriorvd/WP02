import { describe, expect, it } from 'vitest';
import { parseHighlight, plainText } from '../../src/lib/highlight';

describe('highlight markers in headings', () => {
  it('marks text between a pair of asterisks as accent', () => {
    expect(parseHighlight('High-integrity *professional*')).toEqual([
      { text: 'High-integrity ', accent: false },
      { text: 'professional', accent: true },
    ]);
    expect(parseHighlight('*IT* and *web* work').filter((p) => p.accent).map((p) => p.text)).toEqual(['IT', 'web']);
  });

  it('keeps text without a complete pair as written', () => {
    expect(parseHighlight('Plain heading')).toEqual([{ text: 'Plain heading', accent: false }]);
    expect(parseHighlight('5 * 3 = 15')).toEqual([{ text: '5 * 3 = 15', accent: false }]);
    expect(parseHighlight('Empty ** pair')).toEqual([{ text: 'Empty ** pair', accent: false }]);
  });

  it('drops the markers for plain text uses', () => {
    expect(plainText('Documentation from *my work*')).toBe('Documentation from my work');
    expect(plainText('5 * 3')).toBe('5 * 3');
  });
});
