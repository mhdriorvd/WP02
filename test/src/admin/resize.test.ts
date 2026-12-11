import { describe, expect, it } from 'vitest';
import { checkFile, dominantColor, MAX_INPUT_BYTES, targetSizes } from '../../../src/admin/upload/resize';

describe('targetSizes', () => {
  it('scales the long side to 2400/1200/480', () => {
    expect(targetSizes(4000, 3000)).toEqual({
      lg: { w: 2400, h: 1800 },
      md: { w: 1200, h: 900 },
      sm: { w: 480, h: 360 },
    });
  });

  it('never upscales', () => {
    expect(targetSizes(800, 600).lg).toEqual({ w: 800, h: 600 });
    expect(targetSizes(300, 200).sm).toEqual({ w: 300, h: 200 });
  });

  it('uses the height as the long side for portraits', () => {
    expect(targetSizes(3000, 4500).lg).toEqual({ w: 1600, h: 2400 });
  });
});

describe('checkFile', () => {
  it('rejects HEIC and RAW with the export hint', () => {
    for (const name of ['a.heic', 'b.CR2', 'c.nef', 'd.dng', 'e.arw', 'f.cr3', 'g.heif']) {
      expect(checkFile({ name, type: '', size: 1 })).toContain('RAW/HEIC');
    }
  });

  it('rejects other types with a general message', () => {
    const message = checkFile({ name: 'a.gif', type: 'image/gif', size: 1 });
    expect(message).not.toBeNull();
    expect(message).not.toContain('RAW/HEIC');
  });

  it('accepts JPEG, PNG, and WebP up to 50 MB', () => {
    expect(checkFile({ name: 'a.jpg', type: 'image/jpeg', size: MAX_INPUT_BYTES })).toBeNull();
    expect(checkFile({ name: 'a.png', type: 'image/png', size: 1 })).toBeNull();
    expect(checkFile({ name: 'a.webp', type: '', size: 1 })).toBeNull();
    expect(checkFile({ name: 'a.jpg', type: 'image/jpeg', size: MAX_INPUT_BYTES + 1 })).not.toBeNull();
    expect(MAX_INPUT_BYTES).toBe(50 * 1024 * 1024);
  });
});

describe('dominantColor', () => {
  it('averages RGB as upper-case hex', () => {
    expect(dominantColor(new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]))).toBe('#800080');
    expect(dominantColor(new Uint8ClampedArray([10, 20, 30, 255]))).toBe('#0A141E');
  });

  it('falls back to a dark grey for no pixels', () => {
    expect(dominantColor(new Uint8ClampedArray([]))).toBe('#1C1C1C');
  });
});
