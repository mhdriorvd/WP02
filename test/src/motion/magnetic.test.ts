import { describe, expect, it } from 'vitest';
import { magneticOffset } from '../../../src/motion/magnetic';

describe('magneticOffset', () => {
  it('follows the pointer at 30% near the element', () => {
    expect(magneticOffset(10, 0, 200, 60)).toEqual({ x: 3, y: 0 });
    expect(magneticOffset(-20, 10, 200, 60)).toEqual({ x: -6, y: 3 });
  });

  it('clamps each axis to 20 px', () => {
    expect(magneticOffset(100, 0, 200, 60)).toEqual({ x: 20, y: 0 });
    expect(magneticOffset(-150, -120, 200, 60)).toEqual({ x: -20, y: -20 });
  });

  it('lets go outside 1.4 times the larger side', () => {
    expect(magneticOffset(400, 0, 200, 60)).toEqual({ x: 0, y: 0 });
    expect(magneticOffset(280, 0, 200, 60)).toEqual({ x: 20, y: 0 });
  });
});
