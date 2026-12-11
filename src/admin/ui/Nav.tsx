import { SCREENS, type ScreenId } from '../fields';
import { T } from '../text';

const GROUPS = [null, 'Halaman', 'Foto', 'Situs', 'Bantuan & Sistem'] as const;

/** Daftar layar admin, dikelompokkan seperti spec CMS §5. */
export function Nav({ current, onGo }: { current: ScreenId; onGo(screen: ScreenId): void }) {
  return (
    <nav aria-label={T.mainNav} className="grid gap-5">
      {GROUPS.map((group) => {
        const items = SCREENS.filter((s) => s.group === group);
        return (
          <div key={group ?? 'top'} className="grid gap-1">
            {group && <p className="type-mono px-3 pb-1 text-muted">{group}</p>}
            <ul className="grid gap-0.5">
              {items.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => onGo(s.id)}
                    aria-current={s.id === current ? 'page' : undefined}
                    className="flex min-h-11 w-full items-center border-l-2 border-transparent px-3 text-left hover:bg-surface aria-[current=page]:border-text aria-[current=page]:bg-surface aria-[current=page]:font-semibold"
                  >
                    {s.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
