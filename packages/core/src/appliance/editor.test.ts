// Spotřebič v editoru skříně (připomínka uživatele 2026-12-14: „v editoru skříně netuším, jak skříň vlastně
// vypadá“; STAV-nabytek-spotrebice akceptační list E): kresba editoru ukáže spotřebič v přihrádce stejným
// jádrem jako pohled a řez modelu, za čelem nábytku čárkovaně; nesedící nika = orámovaná přihrádka.
import { describe, expect, it } from 'vitest';
import { editorApplianceAt } from '../cabinet/editor-appliances.ts';
import { drawCabinetEditorView } from '../cabinet/editor-view.ts';
import { drawSection } from '../section/draw.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';

const N = 'STAV-nabytek-spotrebice E';

function ovenCabinet(f: Fixture, width = 600): string {
  const [c] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: { x: 0, y: 0 },
    width,
    height: 870,
    depth: 600,
    plinth: 100,
  });
  f.run('cabinet.splitSpace', { cabinetId: c, path: [], dir: 'rows' });
  f.run('cabinet.setSpaceSize', { cabinetId: c, path: [0], size: 590 });
  return c!;
}

const of = (d: { primitives: readonly { source: { elementId?: string; role?: string } }[] }, id: string) =>
  d.primitives.filter((p) => p.source.elementId === id);

describe(`${N}: spotřebič v kresbě editoru skříně`, () => {
  it(`${N}1: čelo i řez editoru kreslí troubu v přihrádce (čelo, ovládací pás), půdorys editoru také`, () => {
    const f = fixture();
    const c = ovenCabinet(f);
    const [oven] = f.run('item.place', {
      template: 'oven',
      mount: { kind: 'slot', cabinetId: c, path: [0] },
    });
    for (const view of ['front', 'section', 'plan'] as const)
      expect(of(drawCabinetEditorView(f.model, c, view), oven!).length, view).toBeGreaterThan(0);
  });

  it(`${N}1: myčka za integrovaným čelem je v čele editoru čárkovaně jako zakryté dílce`, () => {
    const f = fixture();
    const [c] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: { x: 0, y: 0 },
      width: 636,
      height: 870,
      depth: 600,
      plinth: 0,
    });
    const [dw] = f.run('item.place', {
      template: 'dishwasher',
      mount: { kind: 'slot', cabinetId: c, path: [] },
    });
    const roles = of(drawCabinetEditorView(f.model, c!, 'front'), dw!).map((p) => p.source.role);
    expect(roles).toContain('skrytý spotřebič');
  });

  it(`${N}4: nesedící nika – přihrádka v editoru orámovaná položkou grafiky, ve výkresu projektu ne`, () => {
    const f = fixture();
    const c = ovenCabinet(f, 640);
    const [oven] = f.run('item.place', {
      template: 'oven',
      mount: { kind: 'slot', cabinetId: c, path: [0] },
    });
    const frame = (d: ReturnType<typeof drawSection>) =>
      d.primitives.filter((p) => p.source.role === 'nika spotřebiče');
    const shown = frame(drawCabinetEditorView(f.model, c, 'front'));
    expect(shown).toHaveLength(1);
    expect(shown[0]!.source.elementId).toBe(oven);
    expect(shown[0]!.kind === 'line' && shown[0]!.stroke.color).toBe('#d02020');
    const [s] = f.run('section.create', {
      start: { x: -200, y: -800 },
      end: { x: 900, y: -800 },
      direction: 'left',
    });
    expect(frame(drawSection(f.model, s!))).toEqual([]);
    f.run('cabinet.setCorpus', { cabinetId: c, width: 600 });
    expect(frame(drawCabinetEditorView(f.model, c, 'front'))).toEqual([]);
  });

  it(`${N}3: klik na troubu v řezu a půdorysu editoru najde její přihrádku, vedle ní nic`, () => {
    const f = fixture();
    const c = ovenCabinet(f);
    const [oven] = f.run('item.place', {
      template: 'oven',
      mount: { kind: 'slot', cabinetId: c, path: [0] },
    });
    const cab = f.model.cabinets[c]!;
    for (const view of ['section', 'plan'] as const) {
      const pts = of(drawCabinetEditorView(f.model, c, view), oven!).flatMap((p) =>
        'points' in p ? (p.points as { x: number; y: number }[]) : [],
      );
      const xs = pts.map((p) => p.x);
      const ys = pts.map((p) => p.y);
      const mid = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
      expect(editorApplianceAt(f.model, cab, view, mid), view).toEqual([0]);
      expect(editorApplianceAt(f.model, cab, view, { x: mid.x + 5000, y: mid.y }), view).toBeNull();
    }
  });
});
