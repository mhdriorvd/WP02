// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LIMITS, type Photo } from '../../../shared';
import { Appearance } from '../../../src/admin/screens/Appearance';
import { Contact } from '../../../src/admin/screens/Contact';
import { Gallery } from '../../../src/admin/screens/Gallery';
import { Services } from '../../../src/admin/screens/Services';
import { Work } from '../../../src/admin/screens/Work';
import { templateContent } from '../../fixtures/content';
import { renderEditor } from './harness';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function photo(n: number, extra: Partial<Photo> = {}): Photo {
  const id = `ph-test-${n}`;
  return {
    id,
    src: `/images/demo/${id}`,
    ext: 'webp',
    variants: { sm: 480, md: 1200, lg: 2400 },
    w: 2400,
    h: 1600,
    color: '#222222',
    alt: '',
    caption: '',
    seriesId: null,
    inMarquee: false,
    focusX: 50,
    focusY: 50,
    ...extra,
  };
}

describe('Work screen', () => {
  it('deleting a series takes its photos out of it', () => {
    const c = templateContent();
    c.work.series = [{ id: 'se-a', slug: 'a', title: 'Seri A', description: '', meta: '', coverPhotoId: '' }];
    c.photos = [photo(1, { seriesId: 'se-a' }), photo(2, { seriesId: 'se-a' }), photo(3)];
    vi.stubGlobal('confirm', vi.fn(() => true));
    const { draft } = renderEditor(c, <Work />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove series Seri A' }));
    expect(draft().work.series).toEqual([]);
    expect(draft().photos.map((p) => p.seriesId)).toEqual([null, null, null]);
  });

  it('derives a unique slug from the title as it is typed', () => {
    const c = templateContent();
    c.work.series = [
      { id: 'se-a', slug: 'jaringan', title: 'Jaringan', description: '', meta: '', coverPhotoId: '' },
      { id: 'se-b', slug: 'b', title: 'B', description: '', meta: '', coverPhotoId: '' },
    ];
    const { draft } = renderEditor(c, <Work />);
    const titles = screen.getAllByLabelText(/^Series title/);
    fireEvent.change(titles[1], { target: { value: 'Jaringan!' } });
    expect(draft().work.series[1].slug).toBe('jaringan-2');
  });
});

describe('Gallery screen', () => {
  it('stops at 36 marquee photos', () => {
    const c = templateContent();
    c.photos = Array.from({ length: LIMITS.marquee + 1 }, (_, i) => photo(i + 1, { inMarquee: i < LIMITS.marquee }));
    const { draft } = renderEditor(c, <Gallery />);
    expect(screen.getByText(`${LIMITS.marquee}/${LIMITS.marquee}`)).toBeTruthy();
    const boxes = screen.getAllByRole('checkbox', { name: /^Photo \d+ in the gallery$/ }) as HTMLInputElement[];
    const last = boxes[boxes.length - 1];
    expect(last.checked).toBe(false);
    expect(last.disabled).toBe(true);
    fireEvent.click(boxes[0]);
    expect(draft().photos.filter((p) => p.inMarquee)).toHaveLength(LIMITS.marquee - 1);
    expect((screen.getAllByRole('checkbox', { name: /^Photo \d+ in the gallery$/ }).at(-1) as HTMLInputElement).disabled).toBe(false);
  });
});

describe('Services screen', () => {
  it('only one package can be highlighted', () => {
    const c = templateContent();
    const pkg = (id: string, highlighted: boolean) => ({
      id,
      name: id,
      price: '',
      description: '',
      features: [],
      highlighted,
      highlightLabel: '',
      ctaLabel: '',
    });
    c.services.packages = [pkg('pkg-1', true), pkg('pkg-2', false)];
    const { draft } = renderEditor(c, <Services />);
    fireEvent.click(screen.getAllByRole('switch', { name: 'Highlight this package' })[1]);
    expect(draft().services.packages.map((p) => p.highlighted)).toEqual([false, true]);
  });
});

describe('Appearance and Contact screens', () => {
  it('picks an accent preset', () => {
    const { draft } = renderEditor(templateContent(), <Appearance />);
    fireEvent.click(screen.getByRole('radio', { name: /Steel/ }));
    expect(draft().theme.accent).toBe('steel');
  });

  it('shows why a visible section is hidden', () => {
    const c = templateContent();
    c.services.visible = true;
    c.services.packages = [];
    renderEditor(c, <Appearance />);
    expect(screen.getByText('This section is hidden because there are no packages yet.')).toBeTruthy();
  });

  it('warns when Contact is hidden', () => {
    const c = templateContent();
    c.contact.visible = false;
    renderEditor(c, <Contact />);
    expect(screen.getByText('Visitors will have no way to contact you.')).toBeTruthy();
  });

  it('offers a WhatsApp test link only for a valid number', () => {
    const c = templateContent();
    c.contact.whatsappNumber = '6281234567890';
    c.contact.whatsappMessage = '';
    renderEditor(c, <Contact />);
    expect(screen.getByRole('link', { name: 'Test opening WhatsApp' }).getAttribute('href')).toBe('https://wa.me/6281234567890');
  });
});
