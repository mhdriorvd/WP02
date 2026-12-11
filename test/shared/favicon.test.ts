import { describe, expect, it } from 'vitest';
import { faviconDataUrl, faviconSvg, initials } from '../../shared/favicon';

describe('favicon', () => {
  it('takes the first letters of the first and last words', () => {
    expect(initials('M. Rio Rivalda')).toBe('MR');
    expect(initials('Rio')).toBe('R');
    expect(initials('  ')).toBe('');
    expect(initials('nadia kirana putri')).toBe('NP');
  });

  it('draws the initials in the accent colour', () => {
    const svg = faviconSvg('M. Rio Rivalda', 'tungsten');
    expect(svg).toContain('#E8A33D');
    expect(svg).toContain('>MR<');
    expect(svg).toContain('#0E0E0E');
  });

  it('draws an accent dot when there are no initials', () => {
    const svg = faviconSvg('', 'steel');
    expect(svg).toContain('#7FA7C9');
    expect(svg).toContain('<circle');
  });

  it('escapes the name and encodes a data URL', () => {
    expect(faviconSvg('<x> &', 'bone')).not.toContain('<x>');
    const url = faviconDataUrl('Rio', 'olive');
    expect(url.startsWith('data:image/svg+xml,')).toBe(true);
    expect(decodeURIComponent(url.slice('data:image/svg+xml,'.length))).toBe(faviconSvg('Rio', 'olive'));
  });
});
