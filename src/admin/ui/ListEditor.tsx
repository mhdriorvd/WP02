// Daftar yang bisa ditambah, dihapus (dengan konfirmasi), dan diurutkan dengan tombol naik/turun (tanpa drag).
import type { ReactNode } from 'react';
import { useEditor } from '../EditorContext';
import { getIn, type Path } from '../paths';
import { T } from '../text';

interface ListEditorProps<Item> {
  path: Path;
  max: number;
  /** Batas bawah dari validator; tombol hapus nonaktif di batas ini. */
  min?: number;
  /** Nama item untuk tombol dan konfirmasi, huruf kecil: "stat 1", "pengalaman Bank BRI". */
  itemLabel(item: Item, index: number): string;
  addLabel: string;
  /** Item baru; `items` adalah isi daftar saat ini (untuk id unik). */
  create(items: readonly Item[]): Item;
  render(itemPath: Path, item: Item, index: number): ReactNode;
  reorder?: boolean;
  /** Dipanggil setelah item dihapus, untuk membersihkan rujukan ke item itu di bagian lain konten. */
  onRemove?(item: Item): void;
  /** Urutan tampil sebagai indeks asli (misalnya terbaru dulu). Jalur item tetap memakai indeks asli. */
  displayOrder?(items: readonly Item[]): number[];
  empty?: ReactNode;
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function keyOf(item: unknown, index: number): string {
  return item && typeof item === 'object' && 'id' in item && typeof item.id === 'string' ? item.id : String(index);
}

export function ListEditor<Item>({
  path,
  max,
  min = 0,
  itemLabel,
  addLabel,
  create,
  render,
  reorder = false,
  displayOrder,
  onRemove,
  empty,
}: ListEditorProps<Item>) {
  const { draft, set } = useEditor();
  const items = (getIn(draft, path) as Item[] | undefined) ?? [];
  const full = items.length >= max;

  const write = (next: Item[]) => set(path, next);
  const move = (from: number, to: number) => {
    const next = [...items];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    write(next);
  };
  const remove = (index: number) => {
    if (!window.confirm(T.confirmRemove(itemLabel(items[index], index)))) return;
    const removed = items[index];
    write(items.filter((_, i) => i !== index));
    onRemove?.(removed);
  };

  return (
    <div className="grid gap-4">
      {items.length === 0 && empty && <p className="text-sm text-muted">{empty}</p>}
      {items.length > 0 && (
        <ol className="grid gap-4">
          {(displayOrder ? displayOrder(items) : items.map((_, i) => i)).map((i) => {
            const item = items[i];
            const label = itemLabel(item, i);
            return (
              <li key={keyOf(item, i)} className="grid gap-4 border border-line p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="type-mono min-w-0 truncate text-muted">{capitalize(label)}</p>
                  <div className="flex flex-wrap gap-1">
                    {reorder && (
                      <>
                        <button
                          type="button"
                          aria-label={T.moveUp(label)}
                          disabled={i === 0}
                          onClick={() => move(i, i - 1)}
                          className="min-h-11 min-w-11 border border-line px-3 text-sm disabled:opacity-40"
                        >
                          {T.up}
                        </button>
                        <button
                          type="button"
                          aria-label={T.moveDown(label)}
                          disabled={i === items.length - 1}
                          onClick={() => move(i, i + 1)}
                          className="min-h-11 min-w-11 border border-line px-3 text-sm disabled:opacity-40"
                        >
                          {T.down}
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      aria-label={T.removeItem(label)}
                      disabled={items.length <= min}
                      onClick={() => remove(i)}
                      className="min-h-11 border border-line px-3 text-sm disabled:opacity-40"
                    >
                      {T.remove}
                    </button>
                  </div>
                </div>
                {render([...path, i], item, i)}
              </li>
            );
          })}
        </ol>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" disabled={full} onClick={() => write([...items, create(items)])} className="btn-line px-4 disabled:opacity-40">
          {addLabel}
        </button>
        {full && <p className="text-sm text-muted">{T.maxItems(max)}</p>}
      </div>
    </div>
  );
}
