// Zbylé volby z docs/kontrola-menu.md, kapitola 4, druhá část: velikosti na papíře a balíček zobrazení, vlastní
// vzhled prvku, vlastní typ elektro značky. Klik v panelu udělá totéž co příkaz a jde vrátit jedním krokem.
import { exportDisplayPackage, type Id, type Wall } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import type { DisplayFiles } from '../../platform/display-file.ts';
import { answerChoice, openChoice } from '../../session/choice.ts';
import { electroDefaults } from '../../session/electro-defaults.ts';
import { Session } from '../../session/session.ts';
import { must } from '../../testing/tiny-dom.ts';
import { installPanelDom, make, panel } from '../../testing/panel.tsx';

installPanelDom();
const { PaperSizesCard } = await import('../display-settings/PaperSizes.tsx');
const { loadDisplayPackage, saveDisplayPackage } = await import('../display-settings/package-actions.ts');
const { OwnLookNote, OwnLookSection } = await import('./OwnLook.tsx');
const { selectionHeading } = await import('./selection-panels.tsx');
const { SelectedElectroInfo } = await import('../electro/ElectroInfo.tsx');
const { NewElectroInfo } = await import('../electro/NewElectroInfo.tsx');

const T = 'kontrola-menu 4';
const pt = (x: number, y: number) => ({ x, y });
const wall = (s: Session, y: number) =>
  make(s, 'wall.create', {
    storeyId: s.storeyId,
    typeId: s.wallTypeId,
    path: { kind: 'line', start: pt(0, y), end: pt(6000, y) },
  });

describe(`${T}: zobrazení – velikosti na papíře a balíček`, () => {
  it(`${T}: velikost se zapíše do projektu, ostatní zůstanou a Zpět ji vrátí`, () => {
    const s = new Session();
    const before = s.model;
    const p = panel(() => <PaperSizesCard s={s} />);
    p.click('paper-sizes');
    p.type('paper-size-roomText', '2.2');
    expect(s.model.display.paperSizes).toEqual({ ...before.display.paperSizes, roomText: 2.2 });
    s.undo();
    expect(s.model).toBe(before);
  });

  /** Soubor v paměti místo výběru v prohlížeči. */
  const files = (text: string | null) => {
    const saved: string[] = [];
    const f: DisplayFiles = {
      open: () => Promise.resolve(text),
      save: (_name, t) => (saved.push(t), Promise.resolve(true)),
    };
    return { f, saved };
  };

  /** Balíček cizího projektu, kde má Studie jiný popis velikostí. */
  function foreign() {
    const s = new Session();
    make(s, 'display.setPaperSizes', { paperSizes: { labelText: 3.5 } });
    return exportDisplayPackage(s.model.display);
  }

  async function load(s: Session, text: string, answer: string | null) {
    const done = loadDisplayPackage(s, files(text).f);
    await Promise.resolve();
    await Promise.resolve();
    expect(openChoice(s)?.title).toBe('Načíst balíček zobrazení');
    answerChoice(s, answer);
    await done;
  }

  it(`${T}: balíček se po otázce načte jedním krokem; Nahradit nepřidá styly, Ponechat obojí ano`, async () => {
    const s = new Session();
    const before = s.model;
    const styles = () => Object.keys(s.model.display.styles).length;
    const n = styles();
    await load(s, foreign(), 'replace');
    expect(s.model.display.paperSizes.labelText).toBe(3.5);
    expect(styles()).toBe(n);
    s.undo();
    expect(s.model).toBe(before);
    await load(s, foreign(), 'keep-both');
    expect(styles()).toBe(2 * n);
  });

  it(`${T}: zrušená otázka ani cizí soubor nic nezmění; cizí soubor řekne proč`, async () => {
    const s = new Session();
    const before = s.model;
    await load(s, foreign(), null);
    await loadDisplayPackage(s, files(null).f);
    expect(s.toasts).toHaveLength(0);
    await loadDisplayPackage(s, files('{"a":1}').f);
    expect(openChoice(s)).toBeNull();
    expect(s.toasts[0]?.text).toContain('není balíček zobrazení');
    expect(s.model).toBe(before);
  });

  it(`${T}: uložený balíček jde načíst v jiném projektu`, async () => {
    const s = new Session();
    make(s, 'display.setPaperSizes', { paperSizes: { labelText: 4 } });
    const { f, saved } = files(null);
    await saveDisplayPackage(s, f);
    const other = new Session();
    await load(other, must(saved[0]), 'replace');
    expect(other.model.display.paperSizes.labelText).toBe(4);
  });
});

describe(`${T}: vlastní vzhled vybraného prvku`, () => {
  function walls() {
    const s = new Session();
    const ids: Id[] = [wall(s, 0), wall(s, 3000)];
    s.selection.only('wallIds', ids);
    const list = () => ids.map((id) => must(s.model.elements[id]) as Wall);
    return { s, ids, list, p: panel(() => <OwnLookSection s={s} walls={list()} />) };
  }

  it(`${T}: šrafa se přidá k vlastní barvě každé stěny, je vidět a jde vrátit podle stylu`, () => {
    const { s, ids, list, p } = walls();
    const [a = '', b = ''] = ids;
    expect(p.show()).not.toContain('own-look-note');
    expect(selectionHeading(s)?.sub).not.toContain('vlastní vzhled');
    make(s, 'element.setGraphicOverride', { elementIds: [a], effect: { lineColor: '#ff0000' } });
    const before = s.model;
    p.show();
    p.click('own-look-hatch');
    p.click('own-look-hatch-opt-hatch.bez-srafy');
    const hatch = { hatchId: 'hatch.bez-srafy', pen: 1, lineColor: null };
    expect(list().map((w) => w.graphicOverride)).toEqual([{ lineColor: '#ff0000', hatch }, { hatch }]);
    expect(p.text('own-look-note')).toContain('všude: barva čar, šrafa');
    expect(selectionHeading(s)?.sub).toContain('vlastní vzhled');
    s.undo();
    expect(s.model).toBe(before);
    s.redo();
    p.show();
    p.click('own-look-reset');
    expect(list().map((w) => w.graphicOverride ?? null)).toEqual([null, null]);
    expect(p.show()).not.toContain('own-look-note');
    expect(b).not.toBe('');
  });

  it(`${T}: Jen tento pohled zapíše vzhled do pohledu a volba „podle stylu“ hodnotu zruší`, () => {
    const { s, ids, list, p } = walls();
    p.click('own-look-view');
    p.click('own-look-hatch');
    p.click('own-look-hatch-opt-hatch.bez-srafy');
    expect(Object.keys(s.view.elementOverrides).sort()).toEqual([...ids].sort());
    expect(list().every((w) => !w.graphicOverride)).toBe(true);
    expect(p.text('own-look-note')).toContain('v tomto pohledu: šrafa');
    p.click('own-look-hatch');
    p.click('own-look-hatch-opt-by-layer');
    expect(s.view.elementOverrides).toEqual({});
  });

  it(`${T}: místnost s vlastní barvou má poznámku a návrat`, () => {
    const s = new Session();
    make(s, 'wall.rectangle', { storeyId: s.storeyId, typeId: s.wallTypeId, a: pt(0, 0), b: pt(5000, 4000) });
    const id = make(s, 'room.create', { storeyId: s.storeyId, point: pt(2500, 2000) });
    const p = panel(() => <OwnLookNote s={s} ids={[id]} />);
    expect(p.show()).toEqual([]);
    make(s, 'element.setGraphicOverride', { elementIds: [id], effect: { fillColor: '#ffeeaa' } });
    p.show();
    expect(p.text('own-look-note')).toContain('výplň');
    p.click('own-look-reset');
    expect(must(s.model.rooms[id]).graphicOverride ?? null).toBeNull();
  });
});

describe(`${T}: vlastní typ elektro značky`, () => {
  function socket() {
    const s = new Session();
    const id = make(s, 'electro.create', { typeId: 'et-socket', wallId: wall(s, 0), offset: 1000 });
    const el = () => must(s.model.electroElements[id]);
    return { s, el, p: panel(() => <SelectedElectroInfo s={s} elements={[el()]} />) };
  }

  it(`${T}: typ z knihovny jde jen zkopírovat; kopie se přiřadí značce jedním krokem a jde upravit`, () => {
    const { s, el, p } = socket();
    const before = s.model;
    expect(p.click('electro-type-card')).not.toContain('electro-type-name');
    p.click('electro-type-copy');
    const own = el().typeId;
    expect(own).not.toBe('et-socket');
    s.undo();
    expect(s.model).toBe(before);
    s.redo();
    p.show();
    p.pick('electro-type-name', 'Zásuvka IP44');
    p.pick('electro-type-description', 'Zásuvka do vlhka');
    p.type('electro-type-height', '1200');
    expect(s.model.electroTypes[own]).toMatchObject({
      name: 'Zásuvka IP44',
      description: 'Zásuvka do vlhka',
      defaultHeight: 1200,
    });
  });

  it(`${T}: používaný typ smazat nejde a je napsáno proč; nepoužitý se smaže`, () => {
    const { s, p } = socket();
    p.click('electro-type-card');
    expect(p.click('electro-type-copy')).not.toContain('electro-type-delete');
    expect(p.text('electro-type-used')).toContain('prvky ve výkresu: 1');
    const n = panel(() => <NewElectroInfo s={s} />);
    n.click('electro-type-card');
    n.click('electro-type-copy');
    const own = must(electroDefaults(s).typeId);
    expect(s.model.electroTypes[own]).toBeDefined();
    n.click('electro-type-delete');
    expect(s.model.electroTypes[own]).toBeUndefined();
  });
});
