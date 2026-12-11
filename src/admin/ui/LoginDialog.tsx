import { PasscodeForm } from '../screens/Login';
import { T } from '../text';
import { Modal } from './Modal';

/** Sesi habis saat menyimpan: passcode diminta di dialog, draft tetap di memori, lalu `onLoggedIn` mengulang simpan. */
export function LoginDialog({ open, onLoggedIn, onCancel }: { open: boolean; onLoggedIn(): void; onCancel(): void }) {
  return (
    <Modal open={open} onClose={onCancel} title={T.reloginTitle} className="m-auto w-[min(26rem,calc(100vw-2rem))]">
      <p className="text-sm text-muted">{T.reloginBody}</p>
      <PasscodeForm onSuccess={onLoggedIn} />
      <button type="button" onClick={onCancel} className="min-h-11 text-sm text-muted underline">
        {T.cancel}
      </button>
    </Modal>
  );
}
