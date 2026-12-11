// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PhotoViewer, type ViewerItem } from '../../src/components/PhotoViewer';
import { uiText } from '../../src/lib/uiText';
import { templateContent } from '../fixtures/content';

const text = uiText('id');
const photos = templateContent().photos.slice(0, 3);
const items: ViewerItem[] = photos.map((photo, i) => ({ photo, caption: `Foto ${i + 1}`, group: 'Wedding' }));

function counter() {
  return screen.getByTestId('viewer-counter').textContent;
}

afterEach(cleanup);

describe('PhotoViewer', () => {
  it('starts at the given photo and wraps around with the arrow keys', () => {
    render(<PhotoViewer open items={items} startIndex={1} title="Wedding" onClose={() => {}} />);
    expect(screen.getByRole('dialog', { name: 'Wedding' }).getAttribute('aria-modal')).toBe('true');
    expect(counter()).toBe('02 / 03');
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(counter()).toBe('03 / 03');
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(counter()).toBe('01 / 03');
    expect(screen.getByText('Foto 1')).toBeTruthy();
  });

  it('wraps backwards with the previous button', () => {
    render(<PhotoViewer open items={items} startIndex={0} title="Wedding" onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: text.prevPhoto }));
    expect(counter()).toBe('03 / 03');
  });

  it('calls onClose on Escape and on the close button', () => {
    const onClose = vi.fn();
    render(<PhotoViewer open items={items} startIndex={0} title="Wedding" onClose={onClose} />);
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: text.close }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('closes once on Escape, even with a card to fly back to, and returns focus to the trigger', () => {
    const onClose = vi.fn();
    function Harness() {
      const [open, setOpen] = useState(false);
      const [card, setCard] = useState<HTMLElement | null>(null);
      return (
        <>
          <div ref={setCard} data-testid="card" />
          <button type="button" onClick={() => setOpen(true)}>
            Buka
          </button>
          <PhotoViewer
            open={open}
            items={items}
            startIndex={0}
            title="Wedding"
            flipFrom={card}
            onClose={() => {
              onClose();
              setOpen(false);
            }}
          />
        </>
      );
    }
    render(<Harness />);
    const trigger = screen.getByRole('button', { name: 'Buka' });
    trigger.focus();
    fireEvent.click(trigger);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: text.close }));
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('closes on a click anywhere except its buttons, and not at the end of a swipe', () => {
    const onClose = vi.fn();
    render(<PhotoViewer open items={items} startIndex={0} title="Wedding" onClose={onClose} />);
    const stage = screen.getByTestId('viewer-stage');
    fireEvent.click(screen.getByRole('button', { name: text.nextPhoto }));
    fireEvent.click(screen.getByRole('button', { name: text.prevPhoto }));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(stage, { clientX: 200, clientY: 300 });
    fireEvent.pointerUp(stage, { clientX: 100, clientY: 305 });
    fireEvent.click(stage);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(stage, { clientX: 200, clientY: 300 });
    fireEvent.pointerUp(stage, { clientX: 202, clientY: 301 });
    fireEvent.click(stage);
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText('Foto 2'));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('places the arrows beside the photo, inside the stage', () => {
    render(<PhotoViewer open items={items} startIndex={0} title="Wedding" onClose={() => {}} />);
    const stage = screen.getByTestId('viewer-stage');
    expect(stage.contains(screen.getByRole('button', { name: text.prevPhoto }))).toBe(true);
    expect(stage.contains(screen.getByRole('button', { name: text.nextPhoto }))).toBe(true);
  });

  it('never opens with zero photos', () => {
    render(<PhotoViewer open items={[]} startIndex={0} title="Kosong" onClose={() => {}} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('moves forward on a horizontal swipe, and ignores a vertical one', () => {
    render(<PhotoViewer open items={items} startIndex={0} title="Wedding" onClose={() => {}} />);
    const stage = screen.getByTestId('viewer-stage');
    fireEvent.pointerDown(stage, { clientX: 200, clientY: 300 });
    fireEvent.pointerUp(stage, { clientX: 100, clientY: 310 });
    expect(counter()).toBe('02 / 03');
    fireEvent.pointerDown(stage, { clientX: 200, clientY: 300 });
    fireEvent.pointerUp(stage, { clientX: 140, clientY: 120 });
    expect(counter()).toBe('02 / 03');
  });

  it('restarts from startIndex each time it opens', () => {
    const { rerender } = render(<PhotoViewer open items={items} startIndex={2} title="W" onClose={() => {}} />);
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    rerender(<PhotoViewer open={false} items={items} startIndex={2} title="W" onClose={() => {}} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    rerender(<PhotoViewer open items={items} startIndex={2} title="W" onClose={() => {}} />);
    expect(counter()).toBe('03 / 03');
  });
});
