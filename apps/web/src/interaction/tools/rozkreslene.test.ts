// Rozkreslený tvar se neztratí (docs/standard-rucni-kresleni.md 2.4, 2.12): dvojí klik na stejné místo, Enter
// s málo body a Enter hned po kliku. Průchod kreslicích ploch 29. 12. 2026.
import { describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { handleKey } from '../keyboard.ts';
import type { PointerInfo, ToolId } from '../types.ts';

const at = (x: number, y: number): PointerInfo => ({
  ...{ screen: { x: 0, y: 0 }, world: { x, y }, button: 0 },
  ...{ shift: false, ctrl: false, alt: true },
});

function start(tool: ToolId, prepare?: (s: Session) => void) {
  const s = new Session();
  prepare?.(s);
  s.setTool(tool);
  const move = (x: number, y: number) => s.tool.move(at(x, y));
  const click = (x: number, y: number) => (move(x, y), s.tool.down(at(x, y)), s.tool.up(at(x, y)));
  const key = (...keys: string[]) => {
    for (const k of keys) handleKey(s, { key: k, shift: false, ctrl: false, alt: false });
  };
  return {
    ...{ s, move, click, key },
    count: () => Object.keys(s.model.drafts).length + Object.keys(s.model.elements).length,
    marks: () => s.tool.overlay().markers?.length ?? 0,
    toasts: () => s.toasts.map((t) => t.text),
  };
}
const line = (s: Session, x: number, y: number, x2: number, y2: number) =>
  s.run('draft.create', {
    storeyId: s.storeyId,
    shape: { kind: 'line', a: { x, y }, b: { x: x2, y: y2 } },
  });

describe('standard-rucni-kresleni 2.4: rozkreslený tvar se neztratí', () => {
  it.each(['draftLine', 'draftCircle', 'draftRect', 'rect'] as const)(
    'standard-rucni-kresleni 2.4: %s – dvojí klik na stejné místo nechá první bod, další klik tvar dokončí',
    (tool) => {
      const { click, count } = start(tool);
      click(500, 0);
      click(500, 0);
      expect(count()).toBe(0);
      click(3500, 2000);
      expect(count()).toBe(tool === 'rect' ? 4 : 1);
    },
  );

  it('standard-rucni-kresleni 2.4: obdélník s nulovou výškou řekne proč a čeká na jiný roh', () => {
    const { click, count, toasts } = start('draftRect');
    click(500, 0);
    click(3500, 0);
    expect(toasts().at(-1)).toMatch(/moc malý/);
    click(3500, 2000);
    expect(count()).toBe(1);
    expect(toasts().at(-1)).toBe('Obdélník nakreslen.');
  });

  it('standard-rucni-kresleni 2.4: oblouk třemi body v přímce čeká na bod mimo ni', () => {
    const { s, click, count, toasts } = start('draftArc');
    click(0, 0);
    click(1000, 0);
    click(2000, 0);
    expect([count(), toasts().at(-1)]).toEqual([0, 'Body leží v přímce – klikni bod mimo ni.']);
    click(1000, 1000);
    expect(Object.values(s.model.drafts)[0]?.shape.kind).toBe('arc');
    expect(toasts().at(-1)).toBe('Oblouk nakreslen.');
  });

  it.each(['draftHatch', 'slab', 'wallOutline'] as const)(
    'standard-rucni-kresleni 2.12: %s – Enter po dvou bodech řekne, že body nestačí, a kreslí se dál',
    (tool) => {
      const { click, key, count, marks, toasts } = start(tool);
      click(0, 0);
      click(3000, 0);
      key('Enter');
      expect([count(), marks()]).toEqual([0, 2]);
      expect(toasts().at(-1)).toMatch(/dost bodů|aspoň 3 body/);
      click(3000, 2000);
      key('Enter');
      expect(count()).toBeGreaterThan(0);
    },
  );

  it('standard-rucni-kresleni 2.12: pravé tlačítko nehotový obrys desky zruší', () => {
    const { s, click, marks } = start('slab');
    click(0, 0);
    click(3000, 0);
    s.tool.down({ ...at(3000, 0), button: 2 });
    expect(marks()).toBe(0);
  });

  it('pravidla-interakce / příkazy: zrcadlení s dvojím klikem na stejné místo čeká na druhý bod osy', () => {
    const { s, click, count, toasts } = start('mirror', (x) => {
      line(x, 0, 0, 1000, 0);
      x.selection.only('draftIds', Object.keys(x.model.drafts));
    });
    click(2000, 0);
    click(2000, 0);
    expect([s.tool.id, toasts()]).toEqual(['mirror', []]);
    click(2000, 1000);
    expect(count()).toBe(2);
  });
});

describe('standard-rucni-kresleni 2.12: Enter a Backspace', () => {
  it('standard-rucni-kresleni 2.12: Enter hned po kliku nepošle tutéž stěnu podruhé', () => {
    const { click, key, count, toasts } = start('wall');
    click(0, 0);
    click(3000, 0);
    key('Enter');
    expect([count(), toasts()]).toEqual([1, []]);
  });

  it('standard-rucni-kresleni 2.12: oblouková stěna – Enter hned po konci nevytvoří rovnou stěnu', () => {
    const { s, click, key, count } = start('arc');
    click(0, 0);
    click(3000, 0);
    key('Enter');
    expect(count()).toBe(0);
    click(1500, 800);
    expect(Object.values(s.model.elements)[0]).toMatchObject({ path: { kind: 'arc' } });
  });

  it('standard-rucni-kresleni 2.12: oblouková stěna – Backspace ubere konec, pak začátek', () => {
    const { s, click, key, count } = start('arc');
    click(0, 0);
    click(3000, 0);
    key('Backspace');
    click(4000, 0);
    click(2000, 800);
    expect(count()).toBe(1);
    const [w] = Object.values(s.model.elements);
    expect(JSON.stringify(w)).toContain('4000');
  });

  it('standard-rucni-kresleni 2.12: Otočit – Backspace ubere výchozí směr, střed zůstane', () => {
    const { click, key, s, marks } = start('rotate', (x) => {
      line(x, 0, 0, 1000, 0);
      x.selection.only('draftIds', Object.keys(x.model.drafts));
    });
    click(2000, 0);
    click(3000, 0);
    key('Backspace');
    expect([s.tool.id, marks()]).toEqual(['rotate', 1]);
  });

  it('standard-rucni-kresleni 2.13: Oříznout – Enter po oříznutí nesahá na zmizelou čáru', () => {
    const { click, key, toasts } = start('draftTrim', (x) => {
      line(x, 0, 0, 3000, 0);
      line(x, 1500, -1000, 1500, 1000);
    });
    click(500, 0);
    key('Enter');
    expect(toasts().filter((t) => t.includes('neexistuje'))).toEqual([]);
  });

  it('standard-rucni-kresleni 2.13: Elipsa – dvojí klik na střed nic nezadá, další bod je konec poloosy', () => {
    const { click, count, marks, toasts } = start('draftEllipse');
    click(0, 0);
    click(0, 0);
    expect(marks()).toBe(1);
    click(2000, 0);
    click(500, 800);
    expect([count(), toasts()]).toEqual([1, []]);
  });

  it('standard-rucni-kresleni 2.4: napsaná délka pod 1 mm řekne proč a čeká na jinou', () => {
    const { move, click, key, count, toasts } = start('draftLine');
    click(0, 0);
    move(1000, 0);
    key(...'0,5', 'Enter');
    expect([count(), toasts().at(-1)]).toEqual([0, 'Délka musí být aspoň 1 mm.']);
    key('Backspace', 'Backspace', 'Backspace', ...'800', 'Enter');
    expect(count()).toBe(1);
  });

  it('standard-rucni-kresleni 2.13: Mnohoúhelník – moc stran řekne nejvyšší počet', () => {
    const { move, click, key, count, toasts } = start('draftPolygon');
    click(0, 0);
    move(1000, 0);
    key(...'2000', 'Enter');
    expect([count(), toasts().at(-1)]).toEqual([
      0,
      'Stran „2000“ nejde použít: napište nejvýš 1024, nebo ho smažte (Backspace).',
    ]);
  });
});
