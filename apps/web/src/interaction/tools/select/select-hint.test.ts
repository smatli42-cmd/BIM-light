import { describe, expect, it } from 'vitest';
import { Session } from '../../../session/session.ts';
import { selectHint } from './select-hint.ts';

describe('nález 2026-12-30: stavový řádek nového projektu', () => {
  it('nález 2026-12-30: prázdný výkres řekne, čím začít; s první stěnou se vrátí nápověda výběru', () => {
    const s = new Session();
    expect(selectHint(s)).toContain('Začni vlevo nástrojem Stěna');
    const path = { kind: 'line', start: { x: 0, y: 0 }, end: { x: 4000, y: 0 } };
    s.run('wall.create', { storeyId: s.storeyId, typeId: s.wallTypeId, path });
    s.selection.clear();
    expect(selectHint(s)).toContain('Klikni na stěnu');
  });
});
