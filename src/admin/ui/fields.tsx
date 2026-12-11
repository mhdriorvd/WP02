// Field formulir dasar. Nilai, batas, dan tanda wajib dibaca dari draft dan registri `FIELDS`, jadi layar cukup
// menyebut jalurnya dan labelnya.
import { useEffect, useId, useState, type ReactNode } from 'react';
import { pathAttr, useEditor } from '../EditorContext';
import { FIELDS } from '../fields';
import { getIn, pathKey, type Path } from '../paths';
import { T } from '../text';

interface FieldFrameProps {
  id: string;
  label: string;
  help?: ReactNode;
  error: string | null;
  required?: boolean;
  counter?: string;
  children: ReactNode;
}

/** Label, isian, teks bantuan, penghitung, dan pesan error dengan `aria-describedby` yang benar. */
export function FieldFrame({ id, label, help, error, required, counter, children }: FieldFrameProps) {
  return (
    <div className="grid gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="font-medium">
          {label}
          {required && <span className="ml-2 text-sm font-normal text-muted">({T.required})</span>}
        </label>
        {counter && (
          <span className="type-mono shrink-0 text-muted" aria-hidden="true">
            {counter}
          </span>
        )}
      </div>
      {children}
      {help && (
        <p id={`${id}-help`} className="text-sm text-muted">
          {help}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm font-medium text-[#ff8a75]">
          {error}
        </p>
      )}
    </div>
  );
}

export function describedBy(id: string, help: unknown, error: string | null): string | undefined {
  const ids = [help ? `${id}-help` : '', error ? `${id}-error` : ''].filter(Boolean);
  return ids.length > 0 ? ids.join(' ') : undefined;
}

export const inputClass =
  'min-h-11 w-full rounded-none border border-line bg-bg-2 px-3 py-2 text-text placeholder:text-muted/70 aria-[invalid=true]:border-[#ff8a75]';

interface TextFieldProps {
  path: Path;
  label: string;
  help?: ReactNode;
  multiline?: boolean;
  rows?: number;
  placeholder?: string;
  type?: 'text' | 'url' | 'email' | 'tel';
  inputMode?: 'text' | 'numeric' | 'tel' | 'email' | 'url';
  /** Dipanggil setelah nilai diketik, untuk field turunan (misalnya slug seri dari judul). */
  afterChange?(value: string): void;
}

export function TextField({ path, label, help, multiline, rows = 4, placeholder, type = 'text', inputMode, afterChange }: TextFieldProps) {
  const { draft, set, errorFor } = useEditor();
  const spec = FIELDS[pathKey(path)];
  const id = `f-${pathAttr(path)}`;
  const value = String(getIn(draft, path) ?? '');
  const error = errorFor(path);
  const change = (next: string) => {
    set(path, next);
    afterChange?.(next);
  };
  const common = {
    id,
    'data-path': pathAttr(path),
    value,
    placeholder,
    maxLength: spec?.max,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy(id, help, error),
    className: inputClass,
  } as const;
  return (
    <FieldFrame
      id={id}
      label={label}
      help={help}
      error={error}
      required={spec?.required}
      counter={spec?.max !== undefined ? T.counter(value.length, spec.max) : undefined}
    >
      {multiline ? (
        <textarea {...common} rows={rows} onChange={(e) => change(e.target.value)} />
      ) : (
        <input {...common} type={type} inputMode={inputMode} onChange={(e) => change(e.target.value)} />
      )}
    </FieldFrame>
  );
}

/**
 * Angka (misalnya nilai stat). Teks yang bukan angka tetap disimpan apa adanya di draft supaya validator menandainya
 * saat Simpan, bukan diam-diam diubah jadi 0.
 */
export function NumberField({ path, label, help }: { path: Path; label: string; help?: ReactNode }) {
  const { draft, set, errorFor } = useEditor();
  const id = `f-${pathAttr(path)}`;
  const raw = getIn(draft, path);
  const error = errorFor(path);
  const [text, setText] = useState(raw === undefined || raw === null ? '' : String(raw));
  const parse = (t: string): number | string => {
    const n = Number(t.trim().replace(',', '.'));
    return t.trim() !== '' && Number.isFinite(n) ? n : t;
  };
  // Nilai berubah dari luar (pulihkan cadangan, urutan daftar): tampilkan nilai itu.
  useEffect(() => {
    if (parse(text) !== raw) setText(raw === undefined || raw === null ? '' : String(raw));
    // `text` sengaja tidak jadi dependensi: yang diikuti hanya perubahan nilai di draft.
  }, [raw]);
  return (
    <FieldFrame id={id} label={label} help={help} error={error}>
      <input
        id={id}
        data-path={pathAttr(path)}
        type="text"
        inputMode="decimal"
        value={text}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, help, error)}
        onChange={(e) => {
          setText(e.target.value);
          set(path, parse(e.target.value));
        }}
        className={inputClass}
      />
    </FieldFrame>
  );
}

interface ToggleFieldProps {
  path: Path;
  label: string;
  help?: ReactNode;
}

export function ToggleField({ path, label, help }: ToggleFieldProps) {
  const { draft, set } = useEditor();
  const id = `f-${pathAttr(path)}`;
  const checked = getIn(draft, path) === true;
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="flex min-h-11 cursor-pointer items-center gap-3">
        <input
          id={id}
          data-path={pathAttr(path)}
          type="checkbox"
          role="switch"
          checked={checked}
          aria-describedby={help ? `${id}-help` : undefined}
          onChange={(e) => set(path, e.target.checked)}
          className="size-5 shrink-0 accent-[var(--text)]"
        />
        <span>{label}</span>
      </label>
      {help && (
        <p id={`${id}-help`} className="pl-8 text-sm text-muted">
          {help}
        </p>
      )}
    </div>
  );
}

interface SelectFieldProps<V extends string | number> {
  path: Path;
  label: string;
  help?: ReactNode;
  options: readonly { value: V; label: string }[];
}

export function SelectField<V extends string | number>({ path, label, help, options }: SelectFieldProps<V>) {
  const { draft, set, errorFor } = useEditor();
  const id = useId();
  const value = getIn(draft, path) as V;
  const error = errorFor(path);
  return (
    <FieldFrame id={id} label={label} help={help} error={error}>
      <select
        id={id}
        data-path={pathAttr(path)}
        value={String(value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, help, error)}
        onChange={(e) => {
          const picked = options.find((o) => String(o.value) === e.target.value);
          if (picked) set(path, picked.value);
        }}
        className={inputClass}
      >
        {options.map((o) => (
          <option key={String(o.value)} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldFrame>
  );
}

/** Kelompok field dengan judul kecil. */
export function Section({ title, children, intro }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <section className="grid gap-5 border-t border-line pt-6 first:border-t-0 first:pt-0">
      <div className="grid gap-1">
        <h2 className="text-lg font-semibold">{title}</h2>
        {intro && <p className="text-sm text-muted">{intro}</p>}
      </div>
      {children}
    </section>
  );
}
