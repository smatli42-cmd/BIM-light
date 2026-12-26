// Nastavení umístěného panelu a dílu, knihovna dílů a zadání pro AI v levém panelu nábytku (docs/maketa-menu-nabytku.md
// 5 a 6; zadání etapy 2, body 1, 4 a 5). Data vymyšlená.
import {
  buildSample,
  faceEdges,
  faceOf,
  findSample,
  PART_LIBRARY,
  pickedItem,
  sequentialIds,
  type FaceMount,
  type Id,
  type Item,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { pickedBoardsOf } from '../../session/cabinet-board.ts';
import { placeToolOf } from '../../session/item-place-tool.ts';
import { briefText, partBrief, setPartBrief, waitForPart } from '../../session/part-brief.ts';
import { menuRig, type Picked } from '../../testing/menu-rig.tsx';
import { byId, fire, installDom } from '../../testing/tiny-dom.ts';
import { partsFor } from './parts-list.ts';

installDom();
const { MenuPanel } = await import('../cabinet-menu/MenuPanel.tsx');
const T = 'maketa-menu-nabytku';

/** Rozeta z ukázky calouneny-panel jako definice šablony. */
function rosette() {
  const sample = findSample('calouneny-panel');
  const m = sample && buildSample(sample, sequentialIds());
  const t = Object.values(m?.itemTemplates ?? {}).find((x) => x.name === 'Rozeta');
  if (!t) throw new Error('rozeta v ukázce chybí');
  const { id: _i, ...definition } = t;
  return definition;
}

function setup(what: Picked) {
  const r = menuRig(MenuPanel);
  r.show(what, 'nastavit');
  const it = () => pickedItem(r.s.model, pickedBoardsOf(r.id)[0]) as Item;
  const type = (testid: string, value: string) => {
    const el = byId(r.root, testid);
    (el as unknown as { value: string }).value = value;
    for (const k of ['input', 'change', 'blur']) fire(el, k);
    r.draw();
  };
  return { ...r, it, type, count: () => Object.keys(r.s.model.items).length };
}
const edges = (r: ReturnType<typeof setup>) => {
  const it = r.it();
  return faceEdges(r.s.model, it, faceOf(it) as FaceMount);
};

describe(`${T} 5: nastavit panel`, () => {
  it(`${T} 5: míry od čtyř hran, úhel a řada jsou jeden kus`, () => {
    const r = setup('panel');
    r.type('cm-item-right', '80');
    r.type('cm-item-bottom', '500');
    expect(edges(r)).toMatchObject({ right: 80, bottom: 500 });
    r.click('cm-item-turn');
    expect((faceOf(r.it()) as FaceMount).angle).toBe(90);
    r.click('cm-item-turn');
    r.click('cm-item-rows-plus');
    expect(r.it().params).toMatchObject({ rows: 2 });
    expect(r.count()).toBe(1);
  });

  it(`${T} 5: souměrně podle osy přidá druhý kus a zase ho smaže, vyplnit desku nechá panel na desce`, () => {
    const r = setup('panel');
    r.type('cm-item-width', '200');
    r.click('cm-item-twin');
    expect(r.count()).toBe(2);
    r.click('cm-item-twin');
    expect(r.count()).toBe(1);
    r.click('cm-item-fill');
    const e = edges(r);
    expect(Math.min(e?.left ?? -1, e?.right ?? -1, e?.top ?? -1, e?.bottom ?? -1)).toBeGreaterThanOrEqual(0);
    expect(Number(r.it().params['cols']) * Number(r.it().params['rows'])).toBeGreaterThan(1);
  });

  it(`${T} 6.4: výška sedu je pole, šířka zůstane z mezery`, () => {
    const r = setup('mezi');
    r.type('cm-item-level', '450');
    expect(r.it().mount).toMatchObject({ kind: 'between', level: 450, fit: 'width' });
    r.type('cm-item-width', '500');
    expect(r.it().mount).toMatchObject({ fit: 'none' });
    r.click('cm-item-fit');
    expect(r.it().params['width']).toBe(896);
  });
});

describe(`${T} 5: díly`, () => {
  it(`${T} 5: poloha, zrcadlení a počet pod sebou; výměna dílu je jeden krok Zpět`, () => {
    const r = setup('dil');
    r.type('cm-item-left', '150');
    r.click('cm-item-mirror');
    expect(r.it().mirrored).toBe(true);
    r.click('cm-item-rows-plus');
    expect(r.count()).toBe(2);
    r.click('cm-item-rows-minus');
    const was = r.it();
    r.click('cm-item-swap');
    r.click('cm-dil-handleKnob');
    expect(r.count()).toBe(1);
    expect(r.it().mount).toEqual(was.mount);
    expect(r.it().typeId).not.toBe(was.typeId);
    r.s.undo();
    expect(r.s.model.items[was.id]).toEqual(was);
  });

  it(`${T} 5: knihovna nabízí díly programu i vlastní s druhem, klik vezme díl do ruky`, () => {
    const r = setup('nic');
    const made = r.s.run('itemTemplate.create', { definition: rosette() });
    const id = (made.ok ? made.created[0] : '') as Id;
    r.s.run('itemTemplate.create', { definition: PART_LIBRARY['bent-bracket']?.def });
    const kinds = Object.fromEntries(partsFor(r.s.model, 'skrin').map((p) => [p.name, p.kind]));
    expect(kinds).toMatchObject({ Rozeta: 'ozdoba', Madlo: 'úchytka', 'Ohýbaná konzole': 'podpěra' });
    expect(partsFor(r.s.model, 'stul').map((p) => p.kind)).toContain('podnož');
    r.show('nic', 'pridat', 'aidily');
    r.click('cm-dily-úchytka');
    expect(r.ids()).not.toContain(`cm-dil-${id}`);
    r.click('cm-dily-vše');
    r.click(`cm-dil-${id}`);
    expect(placeToolOf(r.id)).toMatchObject({ template: id, name: 'Rozeta' });
  });

  it(`${T} 5: zadání pro AI říká k čemu, popis i míry; hotový díl se sám ukáže a jde umístit`, () => {
    const r = setup('nic');
    r.show('nic', 'pridat', 'novyDil');
    r.click('cm-ai-use-uchytka');
    setPartBrief(r.s, { text: 'Třmen z kulaté tyče', width: 200 });
    r.draw();
    const text = briefText(partBrief(r.s));
    for (const part of ['úchytka na čelo', 'Třmen z kulaté tyče', 'šířka 200', 'itemTemplate.create'])
      expect(text).toContain(part);
    expect(r.ids()).not.toContain('cm-ai-ready');
    waitForPart(r.s);
    const made = r.s.run('itemTemplate.create', { definition: rosette() });
    r.draw();
    expect(r.ids()).toContain('cm-ai-ready');
    r.click('cm-ai-place');
    expect(placeToolOf(r.id)?.template).toBe(made.ok ? made.created[0] : '');
  });
});
