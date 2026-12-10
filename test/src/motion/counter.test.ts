import { describe, expect, it } from 'vitest';
import { statFrame } from '../../../src/motion/counter';

describe('statFrame', () => {
  const stat = { value: 250, suffix: '+' };

  it('counts from zero to the final value', () => {
    expect(statFrame(stat, 0, 'id')).toBe('0+');
    expect(statFrame(stat, 0.5, 'id')).toBe('125+');
    expect(statFrame(stat, 1, 'id')).toBe('250+');
  });

  it('formats thousands like the static number', () => {
    expect(statFrame({ value: 1250, suffix: '+' }, 1, 'id')).toBe('1.250+');
  });

  it('never runs past the final value', () => {
    expect(statFrame(stat, 1.4, 'id')).toBe('250+');
    expect(statFrame(stat, -0.2, 'id')).toBe('0+');
  });
});
