// Periode mulai–selesai dalam bulan dan tahun (disimpan `YYYY-MM`), dengan "Masih berjalan" yang mengosongkan
// tanggal selesai. Durasi dihitung seperti di halaman publik dan hanya ditampilkan.
import { useId } from 'react';
import { formatDuration, monthIndex, monthsInclusive } from '../../lib/timeline';
import { pathAttr, useEditor } from '../EditorContext';
import { getIn, type Path } from '../paths';
import { T } from '../text';
import { inputClass } from './fields';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const FIRST_YEAR = 1950;
const LAST_YEAR = 2099;
const YEARS = Array.from({ length: LAST_YEAR - FIRST_YEAR + 1 }, (_, i) => String(LAST_YEAR - i));
const YM_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

const pad = (n: number) => String(n).padStart(2, '0');

export function thisMonth(now = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
}

interface MonthPickerProps {
  value: string;
  which: 'start' | 'end';
  path: Path;
  error: string | null;
  onChange(value: string): void;
}

function MonthPicker({ value, which, path, error, onChange }: MonthPickerProps) {
  const match = YM_RE.exec(value);
  const year = match?.[1] ?? '';
  const month = match?.[2] ?? '';
  const now = new Date();
  const write = (y: string, m: string) => onChange(`${y || now.getFullYear()}-${m || pad(now.getMonth() + 1)}`);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_6.5rem] gap-2">
      <select
        aria-label={`${which === 'start' ? 'Start' : 'End'} month`}
        data-path={pathAttr(path)}
        value={month}
        aria-invalid={error ? true : undefined}
        onChange={(e) => write(year, e.target.value)}
        className={inputClass}
      >
        {!month && <option value="">Month</option>}
        {MONTHS.map((name, i) => (
          <option key={name} value={pad(i + 1)}>
            {name}
          </option>
        ))}
      </select>
      <select
        aria-label={`${which === 'start' ? 'Start' : 'End'} year`}
        value={year}
        aria-invalid={error ? true : undefined}
        onChange={(e) => write(e.target.value, month)}
        className={inputClass}
      >
        {!year && <option value="">Year</option>}
        {YEARS.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
    </div>
  );
}

interface MonthFieldProps {
  startPath: Path;
  endPath: Path;
  label: string;
}

export function MonthField({ startPath, endPath, label }: MonthFieldProps) {
  const { draft, set, errorFor } = useEditor();
  const id = useId();
  const start = String(getIn(draft, startPath) ?? '');
  const end = String(getIn(draft, endPath) ?? '');
  const ongoing = end === '';
  const startError = errorFor(startPath);
  const endError = errorFor(endPath);
  const duration = YM_RE.test(start) && (ongoing || YM_RE.test(end)) && (ongoing || monthIndex(end) >= monthIndex(start))
    ? formatDuration(monthsInclusive(start, end, new Date()), 'en')
    : null;

  const toggleOngoing = (checked: boolean) => {
    if (checked) set(endPath, '');
    else {
      const now = thisMonth();
      set(endPath, YM_RE.test(start) && monthIndex(start) > monthIndex(now) ? start : now);
    }
  };

  return (
    <fieldset className="grid gap-3" aria-describedby={`${id}-help`}>
      <legend className="pb-1.5 font-medium">{label}</legend>
      <div className="grid gap-1.5">
        <span className="text-sm text-muted">{T.periodStart}</span>
        <MonthPicker value={start} which="start" path={startPath} error={startError} onChange={(v) => set(startPath, v)} />
        {startError && <p className="text-sm font-medium text-[#ff8a75]">{startError}</p>}
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          checked={ongoing}
          onChange={(e) => toggleOngoing(e.target.checked)}
          className="size-5 shrink-0 accent-[var(--text)]"
        />
        <span>{T.ongoing}</span>
      </label>
      {!ongoing && (
        <div className="grid gap-1.5">
          <span className="text-sm text-muted">{T.periodEnd}</span>
          <MonthPicker value={end} which="end" path={endPath} error={endError} onChange={(v) => set(endPath, v)} />
        </div>
      )}
      {endError && <p className="text-sm font-medium text-[#ff8a75]">{endError}</p>}
      <p id={`${id}-help`} className="text-sm text-muted">
        {duration ? T.duration(duration) : T.durationUnknown}
      </p>
    </fieldset>
  );
}
