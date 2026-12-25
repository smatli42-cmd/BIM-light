// Kóty, výškové kóty, razítka, popisky, značka řezu, texty a elektro řízené položkami kresby (navrh-nastaveni-
// zobrazeni, NZ6; akceptační list docs/STAV-zobrazeni.md): každá položka jde zapnout i vypnout a jen ona, stejné
// hodnoty ve stylu i místně, formát výškové kóty, „proč“ a zásah myší do skrytého.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../../commands/all.ts';
import { Editor } from '../../commands/editor.ts';
import type { Primitive } from '../../drawing/primitives.ts';
import { dimensionForm, dimensionFormPatches } from '../../dimension/form.ts';
import { sequentialIds } from '../../ids/index.ts';
import { elevationText, LEVEL_FORMAT } from '../../level-dim/format.ts';
import { roomStampsAt } from '../../room/pick.ts';
import { stampCenter } from '../../room/draw.ts';
import { buildSample } from '../../samples/build.ts';
import { DIMENSION_STYLES_SCENE } from '../../samples/scenes-koty-styly.ts';
import { drawSection } from '../../section/draw.ts';
import { drawView } from '../../view/draw-view.ts';
import { DRAW_ITEMS } from './catalog.ts';
import type { ItemPatches } from './store.ts';
import { viewItemSpec } from './view-items.ts';

const N = 'navrh-nastaveni-zobrazeni / NZ6';
const base = buildSample(DIMENSION_STYLES_SCENE, sequentialIds());
const viewNamed = (name: string) => Object.values(base.views).find((v) => v.name.startsWith(name))!;
const plan = viewNamed('1.NP');
const cut = Object.values(base.sections).find((s) => s.kind === 'section')!;

function setup() {
  const ed = new Editor(base, { registry: createCoreRegistry(), newId: sequentialIds(7) });
  const set = (target: { viewId?: string; styleId?: string }, items: ItemPatches) => {
    const r = ed.execute('display.setItems', { ...target, items });
    if (!r.ok) throw new Error(r.error.message);
  };
  const draw = (id: string): readonly Primitive[] =>
    (ed.model.sections[id] ? drawSection(ed.model, id) : drawView(ed.model, id)).primitives;
  const texts = (id: string) => draw(id).flatMap((p) => (p.kind === 'text' ? [p] : []));
  return { ed, set, draw, texts };
}

const PREFIX = /^(dimension|levelDim|compositionTag|tag|electro)\.|^room\.stamp|^section\.mark/;
/** Ve scéně nejsou: rozvaděč, posunutá značka a přístroj v nábytku; kóty otvorů a skříní mají vlastní etapy. */
const ABSENT = ['electro.boardMark', 'electro.boardFace', 'electro.leader', 'electro.inFurniture'];
const NEW = DRAW_ITEMS.filter(
  (d) => PREFIX.test(d.key) && !ABSENT.includes(d.key) && !('quick' in d && d.quick === true),
);

describe(`${N}: položky kót, popisků a elektra`, () => {
  it.each(NEW.map((d) => [d.key, d] as const))(`${N}: %s jde skrýt a zmizí jen její část`, (key, def) => {
    const { set, draw } = setup();
    const id = def.views.includes('plan') && !key.startsWith('levelDim.top') ? plan.id : cut.id;
    set({ viewId: id }, { [key]: { visible: true } });
    const before = draw(id);
    set({ viewId: id }, { [key]: { visible: false } });
    const after = draw(id);
    expect(after.length).toBeLessThan(before.length);
    expect(after.length).toBeGreaterThan(before.length / 3);
  });

  it(`${N}: stejná hodnota ve stylu i místně dá stejnou kresbu; návrat na výchozí vrátí původní`, () => {
    const items: ItemPatches = {
      'dimension.marker': { options: { shape: 'arrow', size: 3 } },
      'dimension.text': { color: '#c01010', options: { unit: 'cm' } },
      'room.stamp': { options: { fields: ['area', 'name'], size: 3 } },
      'section.markLetter': { options: { size: 7 } },
      'electro.symbol': { options: { size: 6 } },
    };
    const [a, b] = [setup(), setup()];
    const original = a.draw(plan.id);
    a.set({ viewId: plan.id }, items);
    b.set({ styleId: plan.styleId }, items);
    expect(a.draw(plan.id)).toEqual(b.draw(plan.id));
    expect(a.draw(plan.id)).not.toEqual(original);
    a.set({ viewId: plan.id }, Object.fromEntries(Object.keys(items).map((k) => [k, null])));
    expect(a.draw(plan.id)).toEqual(original);
  });

  it(`${N}: tentýž půdorys ve dvou stylech – Studie bez označení okruhu, výška zůstane; místní úprava jen v pohledu`, () => {
    const { texts } = setup();
    const electro = (name: string) =>
      texts(viewNamed(name).id)
        .filter((t) => t.source.role === 'popisek elektro')
        .map((t) => t.text)
        .sort();
    expect(electro('1.NP')).toEqual(['+1150', 'S1', 'Z1', 'Z2']);
    expect(electro('Studie')).toEqual(['+1150']);
    expect(electro('Projekt bez okruhů')).toEqual(['+1150']);
    const numbers = (name: string) =>
      texts(viewNamed(name).id).filter((t) => t.source.role === 'číslo místnosti').length;
    expect([numbers('1.NP'), numbers('Studie'), numbers('Projekt bez okruhů')]).toEqual([2, 0, 2]);
  });

  it(`${N} / ČSN 01 3420: formát výškové kóty je volba – počet míst, znaménko a zápis nuly`, () => {
    expect([elevationText(0), elevationText(2750), elevationText(-150)]).toEqual([
      '±0,000',
      '+2,750',
      '-0,150',
    ]);
    const f = { ...LEVEL_FORMAT, decimals: 2, sign: 'never', zero: 'plain' } as const;
    expect([elevationText(0, f), elevationText(2750, f), elevationText(-150, f)]).toEqual([
      '0,00',
      '2,75',
      '-0,15',
    ]);
    const { set, texts } = setup();
    const levels = () => texts(cut.id).map((t) => t.text).filter((t) => /^[+±]?\d,\d+$/.test(t)); // prettier-ignore
    expect(levels()).toContain('±0,000');
    set({ styleId: cut.styleId }, { 'levelDim.text': { options: { decimals: 1, sign: 'never' } } });
    expect(levels()).toContain('±0,0');
    expect(levels()).toContain('3,0');
  });

  it(`${N}: „proč“ – velikost z velikostí na papíře projektu, ze stylu a z pohledu; návrat na výchozí`, () => {
    const { ed, set } = setup();
    const why = () => {
      const v = ed.model.views[plan.id]!;
      return viewItemSpec(ed.model.display, v, 'dimension.text').options['size']!;
    };
    expect(why()).toMatchObject({
      value: 2.5,
      why: { source: expect.stringContaining('velikosti na papíře projektu') },
    });
    set({ styleId: plan.styleId }, { 'dimension.text': { options: { size: 3 } } });
    const style = why();
    set({ viewId: plan.id }, { 'dimension.text': { options: { size: 4 } } });
    const local = why();
    expect([style.value, local.value]).toEqual([3, 4]);
    expect(local.why.level).toBeGreaterThan(style.why.level);
    set({ viewId: plan.id }, { 'dimension.text': null });
    expect(why()).toEqual(style);
  });

  it(`${N} / základ 11: skryté razítko nemá odkaz a nejde vybrat klikem`, () => {
    const { ed, set } = setup();
    const room = Object.values(base.rooms)[0]!;
    const hit = () => roomStampsAt(ed.model, ed.model.views[plan.id]!, stampCenter(room), 10);
    expect(hit()).toEqual([room.id]);
    set({ viewId: plan.id }, { 'room.stamp': { visible: false } });
    expect(hit()).toEqual([]);
  });

  it(`${N}: rychlé okno kót – barva do čar, zakončení i čísla, pero jen své položce, 0 = odkazová čára k prvku`, () => {
    const { ed, set } = setup();
    set(
      { styleId: plan.styleId },
      dimensionFormPatches({ color: '#1010c0', linePen: 3, extensionLength: 5 }),
    );
    const form = () => dimensionForm(ed.model.display, ed.model.views[plan.id]!);
    expect(form()).toMatchObject({ color: '#1010c0', linePen: 3, extensionPen: null, extensionLength: 5 });
    const color = (k: Parameters<typeof viewItemSpec>[2]) =>
      viewItemSpec(ed.model.display, ed.model.views[plan.id]!, k).color.value;
    expect([color('dimension.extension'), color('dimension.marker'), color('dimension.text')]).toEqual([
      '#1010c0',
      '#1010c0',
      '#1010c0',
    ]);
    set(
      { styleId: plan.styleId },
      dimensionFormPatches({ color: null, linePen: null, extensionLength: null }),
    );
    expect(form()).toMatchObject({ color: null, linePen: null, extensionLength: null });
  });
});
