import { useId, useState, type FormEvent } from 'react';
import { login } from '../api';
import { T } from '../text';
import { inputClass } from '../ui/fields';

/** Isian passcode dengan tombol tampil/sembunyikan; dipakai layar Masuk dan dialog sesi habis. */
export function PasscodeForm({ onSuccess }: { onSuccess(): void }) {
  const id = useId();
  const [passcode, setPasscode] = useState('');
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || passcode === '') return;
    setBusy(true);
    setError(null);
    const result = await login(passcode);
    setBusy(false);
    if (result.ok) {
      setPasscode('');
      onSuccess();
    } else {
      setError(result.message);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      <div className="grid gap-1.5">
        <label htmlFor={id} className="font-medium">
          {T.passcode}
        </label>
        <div className="flex gap-2">
          <input
            id={id}
            type={shown ? 'text' : 'password'}
            autoComplete="current-password"
            autoFocus
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            className={inputClass}
          />
          <button
            type="button"
            onClick={() => setShown((s) => !s)}
            aria-pressed={shown}
            className="min-h-11 shrink-0 border border-line px-3 text-sm"
          >
            {shown ? T.hidePasscode : T.showPasscode}
          </button>
        </div>
        {error && (
          <p id={`${id}-error`} role="alert" className="text-sm font-medium text-[#ff8a75]">
            {error}
          </p>
        )}
      </div>
      <button type="submit" disabled={busy} className="btn-accent justify-center disabled:opacity-60">
        {busy ? T.loggingIn : T.loginButton}
      </button>
    </form>
  );
}

export function Login({ supportContact, onLoggedIn }: { supportContact: string; onLoggedIn(): void }) {
  return (
    <main id="main" className="grid min-h-svh place-items-center p-4">
      <div className="grid w-full max-w-sm gap-6 border border-line bg-bg-2 p-6">
        <h1 className="text-2xl font-semibold">{T.loginTitle}</h1>
        <PasscodeForm onSuccess={onLoggedIn} />
        <p className="text-sm text-muted">
          {supportContact.trim() ? T.forgotWithContact(supportContact.trim()) : T.forgotGeneric}
        </p>
      </div>
    </main>
  );
}
