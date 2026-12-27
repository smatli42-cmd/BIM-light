// Vadný prvek (stěna bez typu – vzniká jen ze souboru) nesmí shodit výkazy, 3D, výběr ani své smazání, a hlášky
// zůstanou vidět i po pádu okna (docs/fronta-nalezu-2.md, Odolnost kresby); náhled obvodu desky nepočítá zbytečně.
import { computeSchedule, type Id, type Model, pickIdsOf, selectAll, type Wall } from '@bim-light/core';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { SlabWallsTool } from '../interaction/tools/slab-walls-tool.ts';
import { uiPick } from '../session/selection.ts';
import { Session } from '../session/session.ts';
import { installPanelDom, make, panel } from '../testing/panel.tsx';
import { freshList } from '../testing/scene-3d.ts';
import { sampleSession } from '../testing/section-driver.ts';
import { must } from '../testing/tiny-dom.ts';
import { Guard } from './guard/Guard.tsx';
import { InfoBox } from './layout/InfoBox.tsx';
import { Toasts } from './Overlays.tsx';

beforeAll(() => {
  installPanelDom();
  vi.stubGlobal(
    'MutationObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
});

const SLOW = 60_000;
const pt = (x: number, y: number) => ({ x, y });
const at = (x: number, y: number, shift = false) =>
  ({ world: pt(x, y), screen: pt(x, y), button: 0, shift, ctrl: false, alt: false }) as const;

/** Ukázkový dům, kterému jedné stěně (s kótou, elektrem i místností) chybí typ. */
function broken(): { m: Model; id: Id } {
  const { model } = sampleSession('dum');
  const wall = must(Object.values(model.elements).find((e): e is Wall => e.category === 'wall'));
  const bad = { ...wall, typeId: 'neni' };
  return { m: { ...model, elements: { ...model.elements, [wall.id]: bad } }, id: wall.id };
}

describe('fronta K6: vadný prvek neshodí zbytek programu', () => {
  it(
    'fronta K6-1: výkazy i 3D domu se stěnou bez typu se spočítají a výkaz řekne, co v něm chybí',
    () => {
      const { m } = broken();
      for (const def of Object.values(m.schedules)) {
        const t = computeSchedule(m, def);
        expect(t.notes?.join(), def.name).toContain('Neúplné: 1 × stěna');
      }
      expect(freshList(m).length).toBeGreaterThan(50);
    },
    SLOW,
  );

  it(
    'fronta K6-2: se stěnou bez typu jde hýbat myší, vybrat vše a vadnou stěnu smazat',
    () => {
      const { m, id } = broken();
      const s = new Session(m);
      s.tool.move(at(1000, 1000));
      expect(selectAll(m, s.view).wallIds.length).toBeGreaterThan(3);
      s.selection.setKinds(uiPick(pickIdsOf(m, [id])));
      const p = panel(() => <InfoBox s={s} />);
      p.click('broken-walls-delete');
      expect(s.toasts.map((t) => t.text).filter((t) => t.includes('neexistuje'))).toEqual([]);
      expect(s.model.elements[id]).toBeUndefined();
      s.undo();
      expect(s.model.elements[id]).toBeDefined();
    },
    SLOW,
  );

  it(
    'fronta K6-2: Info box jde otevřít pro celý výběr i pro kterýkoli prvek domu se stěnou bez typu',
    () => {
      const { m } = broken();
      const shown = (kinds: ReturnType<typeof uiPick>) => {
        const s = new Session(m);
        s.selection.setKinds(kinds);
        const p = panel(() => <InfoBox s={s} />);
        p.show();
        return p.all().length;
      };
      expect(shown(selectAll(m, new Session(m).view))).toBeGreaterThan(100);
      for (const id of [...Object.keys(m.elements), ...Object.keys(m.openings)])
        expect(shown(uiPick(pickIdsOf(m, [id]))), id).toBeGreaterThan(0);
    },
    SLOW,
  );

  it('fronta K6-4: po pádu okna pohledu zůstanou hlášky programu vidět', () => {
    const s = new Session();
    s.toast('Uloženo do prohlížeče');
    const Broken = () => {
      throw new Error('zkouška');
    };
    const p = panel(() => (
      <Guard name="Okno pohledu 1" keep={<Toasts s={s} />}>
        <Broken />
      </Guard>
    ));
    p.show();
    expect(p.all()).toContain('narazila na chybu');
    expect(p.all()).toContain('Uloženo do prohlížeče');
  });
});

describe('fronta DS2-2: Shift + obvod desky', () => {
  it('fronta DS2-2: pohyb po téže stěně a straně náhled znovu nepočítá, druhá strana ano', () => {
    const s = new Session();
    const wall = (a: [number, number], b: [number, number]) =>
      make(s, 'wall.create', {
        ...{ storeyId: s.storeyId, typeId: s.wallTypeId },
        path: { kind: 'line', start: pt(...a), end: pt(...b) },
      });
    make(s, 'wall.rectangle', {
      ...{ storeyId: s.storeyId, typeId: s.wallTypeId },
      ...{ a: pt(0, 0), b: pt(8000, 5000) },
    });
    wall([4000, 0], [4000, 5000]);
    const tool = new SlabWallsTool(s);
    const spy = vi.spyOn(s.editor, 'preview');
    const asked = () => new Set(spy.mock.calls.map((c) => JSON.stringify(c[1]))).size;
    const outline = (x: number, y: number) => {
      tool.move(at(x, y, true));
      return JSON.stringify(tool.overlay().ghosts);
    };
    const left = outline(3950, 2000);
    expect(left).not.toBe('[]');
    for (let y = 2100; y < 3000; y += 100) expect(outline(3950, y)).toBe(left);
    expect(asked()).toBe(1);
    expect(outline(3720, 2500)).not.toBe(left);
    expect(asked()).toBe(2);
  });
});
