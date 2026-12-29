// Okno řezu se ovládá stejně jako půdorys (revize 61-1; základ 20, tabulka rozdílů v docs/STAV-rezy.md): jedna
// tabulka kláves, stejný rámeček, přichytávání podle F3 / F8 / F10, tracker a konec rozdělaných operací.
import { describe, expect, it } from 'vitest';
import { Controller } from '../controller.ts';
import { levelHead } from '../../render/storey-level.ts';
import { at, houseSession } from '../../testing/house-session.ts';
import { dimensioned, EMPTY, room } from './scene.ts';
import { storeyLevels } from './select/storey-level.ts';

const T = 'základ 20 / řez jako půdorys';
type Driver = ReturnType<typeof room>['d'];
const vectors = (d: Driver) => d.runs.splice(0).map((r) => r.params['vector']);

describe(`${T}: výběr`, () => {
  it(`${T}: Ctrl + rámeček odebere, bez klávesy nahradí (standard 2.7a)`, () => {
    const { d, left, right, win } = room();
    d.key('a', { ctrl: true });
    d.drag({ x: 1500, y: 3400 }, { x: 2600, y: -300 }, { ctrl: true });
    const p = d.picked();
    expect(p.wallIds).not.toContain(left);
    expect(p.wallIds).toContain(right);
    expect(p.openingIds ?? []).not.toContain(win);
  });

  it(`${T}: rámeček se kreslí společnou funkcí (Overlay.box), před 4 px není`, () => {
    const { d } = room();
    d.move(EMPTY.x, EMPTY.y);
    d.press();
    d.move(EMPTY.x + 20, EMPTY.y);
    expect(d.overlay().box).toBeUndefined();
    d.move(EMPTY.x - 500, EMPTY.y + 500);
    expect(d.overlay().box).toMatchObject({ crossing: true });
    d.key('Escape');
    expect(d.overlay().box).toBeUndefined();
    d.release();
  });

  it(`${T}: klik do výkresu zavře otevřenou nabídku i pole čísla`, () => {
    const { s, d } = room();
    d.click(2150, 500, { button: 2 });
    expect(s.menu).not.toBeNull();
    d.click(EMPTY.x, EMPTY.y);
    expect(s.menu).toBeNull();
  });

  it(`${T}: předvýběr zhasne, když myš okno opustí`, () => {
    const { d } = room();
    d.move(2150, 500);
    const before = d.canvasCalls();
    d.leave();
    d.paint();
    expect(d.canvasCalls()).toBeGreaterThan(before);
    expect(d.surface.cursor.inside).toBe(false);
  });
});

describe(`${T}: klávesy`, () => {
  it(`${T}: šipky posunou výběr po čáře řezu a svisle (10, Shift 100, Ctrl 1000)`, () => {
    const { d } = room();
    d.click(5850, 500);
    d.key('ArrowRight');
    d.key('ArrowUp', { shift: true });
    d.key('ArrowLeft', { ctrl: true });
    expect(vectors(d)).toEqual([
      { x: 0, y: 10, z: 0 },
      { x: 0, y: 0, z: 100 },
      { x: 0, y: -1000, z: 0 },
    ]);
  });

  it(`${T}: Ctrl+C dá výběr do schránky; vložit jde jen v půdorysu a řez to řekne`, () => {
    const { s, d } = room();
    d.click(5850, 500);
    d.key('c', { ctrl: true });
    expect(s.clipboard).not.toBeNull();
    d.key('d', { ctrl: true });
    expect(s.tool.id).toBe('select');
    expect(s.toasts.at(-1)?.kind).toBe('bad');
  });

  it(`${T}: písmeno zapne jen nástroj, který řez umí`, () => {
    const { s, d } = room();
    d.key('d');
    expect(s.tool.id).toBe('dimension');
    d.key('w');
    expect(s.tool.id).toBe('dimension');
    d.key('j');
    expect(s.tool.id).toBe('beam');
    d.key('l', { shift: true });
    expect(s.tool.id).toBe('draftLine');
  });

  it(`${T}: Home ukáže celý řez, Z vybrané, půdorys zůstane`, () => {
    const { s, d } = room();
    const plan = { ...s.viewport };
    const all = d.v.s;
    d.click(2150, 500);
    d.key('z');
    expect(d.v.s).toBeGreaterThan(all);
    d.key('Home');
    expect(d.v.s).toBeCloseTo(all, 6);
    expect({ ...s.viewport }).toEqual(plan);
  });

  it(`${T}: Esc při cizím nástroji (Stěna) zruší výběr a pak vrátí Výběr`, () => {
    const { s, d } = room();
    s.setTool('wall');
    d.click(2150, 500);
    expect(d.picked()).toHaveProperty('wallIds');
    d.key('Escape');
    expect([s.selection.empty, s.tool.id]).toEqual([true, 'wall']);
    d.key('Escape');
    expect(s.tool.id).toBe('select');
  });
});

describe(`${T}: přichytávání a tracker`, () => {
  it(`${T}: F3 vypne body prvků, F8 drží vodorovně / svisle, F10 vypne kroky 15°`, () => {
    const { d } = room();
    d.click(5850, 500);
    d.key('m');
    d.move(6290, 3010);
    expect(d.snap()).toMatch(/^roh/);
    d.key('F3');
    expect(d.snap()).toBe('');
    d.click(7000, 1000);
    d.move(8000, 1030);
    expect(d.snap()).toBe('vodorovně');
    d.key('F10');
    expect(d.snap()).toBe('');
    d.key('F8');
    d.move(8000, 1300);
    d.press();
    expect(vectors(d)).toEqual([{ x: 0, y: 1000, z: 0 }]);
  });

  it(`${T}: přesun má v trackeru vzdálenost i úhel, před základním bodem nic`, () => {
    const { d } = room();
    d.click(5850, 500);
    d.key('m');
    d.move(7000, 1000, { alt: true });
    expect(d.tracker()).toEqual([]);
    d.press({ alt: true });
    d.move(7000, 1500, { alt: true });
    expect(d.tracker()).toEqual(['Vzdálenost: 500', 'Úhel: 90°']);
    expect(d.hint()).toMatch(/cíl/);
  });

  it(`${T}: přichytí se i ke 2D kresbě řezu (kterýmkoli nástrojem)`, () => {
    const { d } = dimensioned();
    d.click(5850, 500);
    d.key('m');
    d.move(1200, 510);
    expect(d.snap()).toBe('hrana – čára');
  });

  it(`${T}: napsané číslo drží směr zamčený Shiftem i po jeho puštění (řez i půdorys)`, () => {
    const s = houseSession();
    const c = new Controller(s);
    s.setTool('draftLine');
    c.down({ ...at(200, 200), alt: true });
    c.up(at(200, 200));
    c.move({ ...at(400, 230), shift: true });
    for (const k of '750') c.key({ key: k, shift: false, ctrl: false, alt: false });
    expect(s.tool.tracker()?.find((f) => f.label === 'Úhel')?.value).toMatch(/^0°$/);
  });
});

describe(`${T}: rozdělané operace`, () => {
  it(`${T}: Zpět během tažení úchopu tah zruší (revize 50-2)`, () => {
    const { s, d } = room();
    d.click(5850, 500);
    s.run('selection.move', { wallIds: s.selection.walls, vector: { x: 0, y: 0, z: 10 } });
    s.undo();
    s.redo();
    d.names();
    d.move(5850, 3010);
    d.press();
    d.move(5850, 2500, { alt: true });
    d.key('z', { ctrl: true });
    d.release();
    expect(d.names()).toEqual([]);
  });

  it(`${T}: Esc zruší i tažení kóty, úrovně a popisu`, () => {
    const { d } = dimensioned();
    for (const a of [
      { x: 5000, y: 3000 },
      { x: 6600, y: 700 },
      { x: 3000, y: 3400 },
    ]) {
      d.move(a.x, a.y);
      d.press();
      d.move(a.x + 400, a.y + 300);
      d.key('Escape');
      d.release();
    }
    expect(d.names()).toEqual([]);
  });

  it(`${T}: klik na úchyt 2D kresby bez tažení nic nezmění`, () => {
    const { d } = dimensioned();
    d.click(800, 500);
    d.click(1505, 505);
    expect(d.names()).toEqual([]);
  });
});

describe(`${T}: nálezy kontroly rozdílu`, () => {
  it(`${T}: druhý klik do základního bodu nic nezkopíruje ani neposune, nástroj čeká dál`, () => {
    for (const [key, tool] of [
      ['m', 'move'],
      ['k', 'copy'],
      ['p', 'array'],
    ] as const) {
      const { s, d } = room();
      d.click(5850, 500);
      d.key(key);
      d.click(6300, 3000);
      d.click(6300, 3000);
      expect([d.names(), s.tool.id]).toEqual([[], tool]);
    }
  });

  it(`${T}: totéž v půdorysu – kopie přesně na originálu nevznikne`, () => {
    const s = houseSession();
    const c = new Controller(s);
    s.selection.only('wallIds', [
      Object.values(s.model.elements).find((e) => e.category === 'wall')?.id ?? '',
    ]);
    s.setTool('copy');
    const before = Object.keys(s.model.elements).length;
    for (let i = 0; i < 2; i++) {
      c.move(at(300, 300));
      c.down(at(300, 300));
      c.up(at(300, 300));
    }
    expect([Object.keys(s.model.elements).length, s.tool.id]).toEqual([before, 'copy']);
  });

  it(`${T}: posun prostředním tlačítkem – ručička hned při stisku, po puštění zmizí`, () => {
    const { d } = room();
    d.move(EMPTY.x, EMPTY.y);
    d.press({ button: 1 });
    expect(d.canvas.style.cursor).toBe('grabbing');
    d.release({ button: 1 });
    expect(d.canvas.style.cursor).toBe('default');
  });

  it(`${T}: 2D čára přes úchop vybrané stěny se klikem vybere, úchop netáhne`, () => {
    const { s, d, sec, right } = room();
    const shape = { kind: 'line', a: { x: 5000, y: 3000 }, b: { x: 6700, y: 3000 } };
    expect(s.run('draft.create', { sectionId: sec.id, shape }).ok).toBe(true);
    s.selection.only('wallIds', [right]);
    d.names();
    d.drag({ x: 5850, y: 3000 }, { x: 5850, y: 2500 });
    expect(d.names()).toEqual([]);
    expect(d.picked()).toHaveProperty('draftIds');
  });
});

describe('revize 58-1 / okno řezu', () => {
  it('revize 58-1 / okno řezu: pohyb myši, který nezmění předvýběr, okno nepřekreslí', () => {
    const { d } = room();
    d.move(EMPTY.x, EMPTY.y);
    d.move(EMPTY.x + 5, EMPTY.y);
    const before = d.canvasCalls();
    for (let i = 0; i < 20; i++) d.move(EMPTY.x + i, EMPTY.y);
    expect(d.canvasCalls()).toBe(before);
    d.move(2150, 500);
    expect(d.canvasCalls()).toBeGreaterThan(before);
  });
});

describe('zkušební stavby 6-7 / Domeček v řezu', () => {
  it('zkušební stavby 6-7 / Domeček v řezu: značky podlaží s názvem a výškou se vejdou do okna celé', () => {
    const { d } = room();
    d.surface.zoomTo(false);
    const v = d.surface.viewport;
    const heads = storeyLevels(d.surface.space).flatMap((l) =>
      (['left', 'right'] as const).map((side) => levelHead(v, l, side)),
    );
    expect(heads.length).toBeGreaterThan(0);
    for (const h of heads) {
      expect(h.shelf.x).toBeGreaterThanOrEqual(0);
      expect(h.shelf.x).toBeLessThanOrEqual(v.width);
    }
  });
});
