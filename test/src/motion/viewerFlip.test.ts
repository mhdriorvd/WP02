import { describe, expect, it } from 'vitest';
import { containRect, flipDelta } from '../../../src/motion/viewerFlip';

describe('containRect', () => {
  it('letterboxes a wide photo in a tall box', () => {
    expect(containRect({ left: 0, top: 0, width: 1000, height: 800 }, 3000, 2000)).toEqual({
      left: 0,
      top: 66.66666666666669,
      width: 1000,
      height: 666.6666666666666,
    });
  });

  it('pillarboxes a tall photo in a wide box', () => {
    expect(containRect({ left: 100, top: 50, width: 1200, height: 600 }, 800, 1000)).toEqual({
      left: 460,
      top: 50,
      width: 480,
      height: 600,
    });
  });
});

describe('flipDelta', () => {
  it('moves and scales the viewer photo onto the card cover', () => {
    const viewer = { left: 200, top: 100, width: 1000, height: 600 };
    const card = { left: 50, top: 400, width: 250, height: 150 };
    expect(flipDelta(viewer, card)).toEqual({ x: -525, y: 75, scale: 0.25 });
  });

  it('stays put when the boxes match', () => {
    const box = { left: 10, top: 10, width: 300, height: 200 };
    expect(flipDelta(box, box)).toEqual({ x: 0, y: 0, scale: 1 });
  });
});
