// Okna a nabídka záloh (docs/STAV-ukladani.md 26–35): co je otevřené a jak se místo s verzemi jmenuje v hláškách.
import { flag } from '../flags.ts';
import type { Session } from './session.ts';

/** `list` = okno Zálohy, `settings` = nastavení záloh, `offer` = nabídka vybrat složku pod ikonou Uložit. */
export type BackupWindow = 'list' | 'settings' | 'offer';

const open = new WeakMap<Session, BackupWindow>();

export const backupWindow = (s: Session) => open.get(s);

export function openBackupWindow(s: Session, w: BackupWindow) {
  open.set(s, w);
  s.changed();
}

export function closeBackupWindow(s: Session) {
  open.delete(s);
  s.changed();
}

/** Kde uživatel najde starší verze projektu. */
export const versionsMenu = () => (flag('zalohy') ? 'Soubor › Zálohy' : 'Soubor › Verze v prohlížeči');
