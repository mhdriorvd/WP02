// Jalur ke nilai di dalam konten (`['experience', 'entries', 2, 'role']`) dan cara membaca serta menggantinya
// tanpa mengubah objek aslinya. Dipakai draft, field formulir, dan pemetaan error validator ke field.

export type Path = readonly (string | number)[];

export function getIn(obj: unknown, path: Path): unknown {
  let current: unknown = obj;
  for (const key of path) {
    if (current === null || typeof current !== 'object') return undefined;
    current = (current as Record<string | number, unknown>)[key];
  }
  return current;
}

/** Salinan baru di sepanjang `path` dengan `value` di ujungnya; cabang lain tetap objek yang sama. */
export function setIn<T>(obj: T, path: Path, value: unknown): T {
  if (path.length === 0) return value as T;
  const [head, ...rest] = path;
  const source = obj as unknown;
  if (Array.isArray(source)) {
    const copy = source.slice();
    copy[head as number] = setIn(copy[head as number], rest, value);
    return copy as T;
  }
  const record = (source ?? {}) as Record<string, unknown>;
  return { ...record, [head]: setIn(record[head as string], rest, value) } as T;
}

/** Kunci registri: indeks larik menjadi `[]`, misalnya `experience.entries[].duties[]`. */
export function pathKey(path: Path): string {
  let out = '';
  for (const part of path) {
    if (typeof part === 'number') out += '[]';
    else out += out === '' ? part : `.${part}`;
  }
  return out;
}

const ERROR_RE = /^([A-Za-z][\w]*(?:\[\d+\]|\.[A-Za-z][\w]*)*): (.+)$/s;

/** Error validator berformat `"<path>: <pesan>"`; selain itu `null` (misalnya pesan umum dari server). */
export function parseErrorPath(error: string): { path: Path; key: string; message: string } | null {
  const match = ERROR_RE.exec(error.trim());
  if (!match) return null;
  const path: (string | number)[] = [];
  for (const token of match[1].matchAll(/([A-Za-z][\w]*)|\[(\d+)\]/g)) {
    path.push(token[1] !== undefined ? token[1] : Number(token[2]));
  }
  return { path, key: pathKey(path), message: match[2] };
}

/** Id baru `<prefix>-<n>` (pola ITEM_ID_RE) yang belum dipakai di `existing`. */
export function newItemId(prefix: string, existing: readonly string[]): string {
  const taken = new Set(existing);
  let n = 1;
  while (taken.has(`${prefix}-${n}`)) n++;
  return `${prefix}-${n}`;
}
