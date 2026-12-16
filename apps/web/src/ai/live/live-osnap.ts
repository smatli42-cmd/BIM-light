// Úchopy F3 pro AI (nástroj app_osnap; standard ručního kreslení 2.19, přepínač osnap): stejná změna jako
// nabídka ▾ u F3 (session/osnap.ts › setOsnap). Mění nastavení uživatele, model ani Zpět ne.
import type { OsnapChange, ToolReply } from '@bim-light/core';
import { flag } from '../../flags.ts';
import { setOsnap } from '../../session/osnap.ts';
import type { Session } from '../../session/session.ts';

const fail = (code: string, message: string): ToolReply => ({ ok: false, error: { code, message } });
const list = (v: unknown): string[] | undefined =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : undefined;

export function liveOsnap(s: Session, args: Record<string, unknown>): ToolReply {
  if (!flag('osnap')) return fail('flag-off', 'Nastavení úchopů je jen s přepínačem ?flags=osnap.');
  const preset = args['preset'];
  const [modes, add, remove] = [list(args['modes']), list(args['add']), list(args['remove'])];
  const c: OsnapChange = {
    ...(modes && { modes }),
    ...(add && { add }),
    ...(remove && { remove }),
    ...((preset === 'all' || preset === 'none' || preset === 'default') && { preset }),
  };
  const changing = Object.keys(c).length > 0;
  const err = changing ? setOsnap(s, c) : null;
  if (err) return fail('invalid', err);
  if (changing) s.changed();
  return { ok: true, data: { modes: [...s.osnap.modes], objectSnap: s.screen.snap } };
}
