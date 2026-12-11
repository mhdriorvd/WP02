import { useLayoutEffect, useRef, useState } from 'react';
import type { ExperienceEntry, ExperienceKind } from '../../shared';
import { LogoTile } from '../components/LogoTile';
import { RevealHeading } from '../components/RevealHeading';
import { SectionLabel } from '../components/SectionLabel';
import { useSite } from '../components/SiteContext';
import { findPhoto } from '../lib/content';
import {
  formatDuration,
  formatPeriod,
  groupExperience,
  kindCounts,
  monthsInclusive,
  showFilter,
  type ExperienceFilter,
} from '../lib/timeline';
import { gsap, refreshScrollTriggers } from '../motion/gsap';
import { NAV_OFFSET, scrollToY } from '../motion/smoothScroll';
import { useMotion } from '../motion/useMotion';

/** Butir tugas yang tampil sebelum tombol "Lihat semua". */
const VISIBLE_DUTIES = 2;
const KINDS: readonly ExperienceKind[] = ['work', 'organization'];

/** Jarak awal timeline dari bawah navbar setelah filter diganti. */
const TIMELINE_GAP = 24;

/**
 * Timeline vertikal (Plan 4): terbaru di atas, peran di organisasi yang sama dalam satu grup, durasi dihitung dari
 * tanggal. Desktop: kepala bagian dan filter di kolom kiri yang menempel, timeline di kanan. Gerak: garis timeline
 * tergambar mengikuti scroll.
 */
export function Experience() {
  const { content, text, visible } = useSite();
  const { experience, meta } = content;
  const [filter, setFilter] = useState<ExperienceFilter>('all');
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set());
  const sectionRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const lineRef = useRef<HTMLSpanElement>(null);
  const [now] = useState(() => new Date());

  const groups = groupExperience(experience.entries, filter);
  const counts = kindCounts(experience.entries);
  const workShown = visible.includes('work');

  useMotion(
    sectionRef,
    (mode) => {
      if (mode === 'reduced' || !lineRef.current || !listRef.current) return;
      gsap.fromTo(
        lineRef.current,
        { scaleY: 0 },
        {
          scaleY: 1,
          ease: 'none',
          scrollTrigger: { trigger: listRef.current, start: 'top 75%', end: 'bottom 60%', scrub: true },
        },
      );
    },
    [filter],
  );

  // Tinggi bagian ini berubah, jadi pin trek Work di bawahnya harus dihitung ulang (Review Focus 1).
  const mounted = useRef(false);
  const filterPicked = useRef(false);
  useLayoutEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    refreshScrollTriggers();
    // Di desktop filter menempel di kolom kiri, jadi bisa diklik saat sudah jauh di bawah daftar. Daftar yang menyusut
    // membuat posisi scroll yang sama jatuh di bagian berikutnya; bawa kembali awal timeline ke bawah navbar.
    if (!filterPicked.current) return;
    filterPicked.current = false;
    const top = listRef.current?.getBoundingClientRect().top;
    if (top !== undefined && top < NAV_OFFSET) scrollToY(window.scrollY + top - NAV_OFFSET - TIMELINE_GAP);
  }, [filter, expanded]);

  const pickFilter = (value: ExperienceFilter) => {
    if (value === filter) return;
    filterPicked.current = true;
    setFilter(value);
  };

  const toggle = (id: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const renderRole = (entry: ExperienceEntry) => {
    const open = expanded.has(entry.id);
    const listId = `${entry.id}-duties`;
    const details = [
      entry.location,
      formatPeriod(entry.start, entry.end, meta.lang, text.present),
      formatDuration(monthsInclusive(entry.start, entry.end, now), meta.lang),
    ].filter(Boolean);
    return (
      <article key={entry.id} className="mt-5 first:mt-4">
        <h4 className="text-lg text-text">{entry.role}</h4>
        <p className="type-mono mt-1 text-muted">{details.join(' · ')}</p>
        {entry.duties.length > 0 && (
          <ul id={listId} className="mt-4 list-[square] space-y-2 pl-5 text-muted marker:text-line">
            {entry.duties.map((duty, i) => (
              <li key={i} hidden={!open && i >= VISIBLE_DUTIES}>
                {duty}
              </li>
            ))}
          </ul>
        )}
        {(entry.duties.length > VISIBLE_DUTIES || (entry.workLink && workShown)) && (
          <div className="mt-2 flex flex-wrap gap-x-6">
            {entry.duties.length > VISIBLE_DUTIES && (
              <button
                type="button"
                aria-expanded={open}
                aria-controls={listId}
                onClick={() => toggle(entry.id)}
                className="type-mono inline-flex min-h-11 cursor-pointer items-center text-muted transition-colors hover:text-text"
              >
                {open ? text.showLess : text.showAll(entry.duties.length)}
              </button>
            )}
            {entry.workLink && workShown && (
              <a href="#work" className="type-mono inline-flex min-h-11 items-center text-muted transition-colors hover:text-text">
                {text.seeWorkPhotos}
              </a>
            )}
          </div>
        )}
      </article>
    );
  };

  return (
    <section ref={sectionRef} id="experience" className="bg-bg px-4 pt-24 pb-28 sm:px-8 lg:pt-36 lg:pb-40">
      <div className="grid gap-12 lg:grid-cols-12 lg:gap-x-8">
        <div className="lg:sticky lg:top-24 lg:col-span-4 lg:self-start">
          <SectionLabel id="experience" label={experience.label} />
          {experience.heading && (
            <RevealHeading className="type-display mt-6 text-[clamp(2.5rem,6vw,6rem)]" text={experience.heading} />
          )}
          {showFilter(experience.entries) && (
            <div role="group" aria-label={text.filterExperience} className="mt-8 flex flex-wrap gap-2">
              {(['all', ...KINDS] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={filter === value}
                  onClick={() => pickFilter(value)}
                  className="btn-line type-mono min-h-11 cursor-pointer transition-colors aria-pressed:bg-text aria-pressed:text-bg"
                >
                  {value === 'all' ? text.filterAll(experience.entries.length) : text.filterKind[value](counts[value])}
                </button>
              ))}
            </div>
          )}
        </div>

        <ol ref={listRef} data-timeline className="relative space-y-14 pl-8 sm:pl-12 lg:col-span-8">
          <span
            ref={lineRef}
            aria-hidden="true"
            data-timeline-line
            className="absolute inset-y-0 left-[3px] w-px origin-top bg-line"
          />
          {groups.map((group) => {
            const logo = findPhoto(content, group.roles.find((r) => r.logoPhotoId)?.logoPhotoId ?? '');
            return (
              <li key={group.roles[0].id} className="relative">
                <span
                  aria-hidden="true"
                  className="absolute top-[1.1rem] -left-8 size-[7px] bg-text sm:-left-12"
                />
                <div className="flex items-center gap-4">
                  {logo && <LogoTile photo={logo} />}
                  <h3 className="type-display text-[clamp(1.5rem,2.4vw,2.25rem)]">{group.organization}</h3>
                </div>
                {group.roles.map(renderRole)}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
