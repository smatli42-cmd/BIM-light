// Zkratky okna řezu mimo nástroje (vyčleněno ze section-input.ts): Ctrl+Z / Ctrl+Y (jedno Undo vrátí celé
// tažení úchopu) a M / K / P spustí přesun, kopii a pole výběru jako v půdorysu.
import type { Session } from '../../session/session.ts';

export function sectionShortcut(s: Session, key: string, ctrl: boolean, busy: boolean): boolean {
  if (ctrl && /^[zy]$/i.test(key)) {
    if (key.toLowerCase() === 'z') s.editor.undo();
    else s.editor.redo();
    s.changed();
    return true;
  }
  const id = ({ m: 'move', k: 'copy', p: 'array' } as const)[key.toLowerCase() as 'm' | 'k' | 'p'];
  if (ctrl || !id || busy) return false;
  s.setTool(id);
  return true;
}
