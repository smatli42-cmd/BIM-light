// Rychlé volby vrstev berou vrstvu z kategorie každého vybraného prvku přes registr druhů (revize 63-1):
// dřív znaly jen stěny, otvory a kóty a s vybranou deskou odpověděly „Nejdřív vyber prvky.“
import {
  annotationState,
  categoryState,
  layerForCategory,
  layerPath,
  layerState,
  type Category,
  type Id,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { hideSelectedLayers, invertLayers, selectedLayers } from './layer-actions.ts';

const pt = (x: number, y: number) => ({ x, y });

function make(s: Session, name: string, params: unknown): Id[] {
  const r = s.run(name, params);
  if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
  return r.created as Id[];
}

function scene() {
  const s = new Session();
  const storeyId = s.storeyId;
  const path = { kind: 'line', start: pt(0, 0), end: pt(9000, 0) };
  const [wall] = make(s, 'wall.create', { storeyId, typeId: s.wallTypeId, path });
  const typeId = Object.values(s.model.slabTypes)[0]?.id;
  const [slab] = make(s, 'slab.create', { storeyId, typeId, rect: { a: pt(0, 0), b: pt(9000, 6000) } });
  const [stair, railing] = make(s, 'stair.createPreset', {
    storeyId,
    shape: 'straight',
    origin: pt(1200, 1500),
    width: 1000,
    railings: 'right',
  });
  const [dim] = make(s, 'dimension.create', {
    kind: 'length',
    ref: { wallId: wall, face: 'ref' },
    viewId: s.viewId,
  });
  const ids = { wall, slab, stair, railing, dim };
  return { s, ...(ids as Record<keyof typeof ids, Id>) };
}

const layerOf = (s: Session, c: Category) => layerForCategory(s.model.display, c)?.id as Id;
const hiddenLayers = (s: Session) =>
  Object.keys(s.model.display.layers)
    .filter((id) => !layerState(s.model.display, s.view, id).visible)
    .sort();

describe('revize 63-1: vrstvy označených prvků přes registr druhů', () => {
  it('revize 63-1: vybraná deska, schodiště a zábradlí dají vrstvu své kategorie; kóta skupinu anotací', () => {
    const c = scene();
    const { s } = c;
    s.selection.only('slabIds', [c.slab]);
    expect(selectedLayers(s)).toEqual([layerOf(s, 'slab')]);
    s.selection.setKinds({
      stairIds: [c.stair],
      railingIds: [c.railing],
      wallIds: [c.wall],
      dimensionIds: [c.dim],
    });
    // Schodiště a zábradlí leží na jedné vrstvě – ve výsledku je jednou.
    const want = [
      layerOf(s, 'wall'),
      layerOf(s, 'stair'),
      layerOf(s, 'railing'),
      s.model.dimensions[c.dim]?.annotationLayerId,
    ];
    expect(selectedLayers(s).sort()).toEqual([...new Set(want)].sort());
  });

  it('revize 63-1: Skrýt vrstvy označených s vybranou deskou skryje vrstvu desek – jako příkaz', () => {
    const c = scene();
    const { s } = c;
    const before = hiddenLayers(s);
    const slabLayer = layerOf(s, 'slab');
    expect(before).not.toContain(slabLayer);
    s.selection.only('slabIds', [c.slab]);
    hideSelectedLayers(s, false);
    expect(s.toasts).toEqual([]);
    const byMouse = hiddenLayers(s);
    expect(byMouse).toEqual([...before, slabLayer].sort());
    s.undo();
    expect(hiddenLayers(s)).toEqual(before);
    make(s, 'view.setLayerStates', { viewId: s.view.id, states: { [slabLayer]: { visible: false } } });
    expect(hiddenLayers(s)).toEqual(byMouse);
  });

  it('revize 63-1: Skrýt ostatní vrstvy s vybraným schodištěm nechá jen jeho vrstvu', () => {
    const c = scene();
    const { s } = c;
    s.selection.only('stairIds', [c.stair]);
    hideSelectedLayers(s, true);
    const stairLayer = layerOf(s, 'stair');
    // Strom vrstev (navrh-hladiny-kategorie 4.1): rodič Schodiště a zábradlí zůstane, jinak by schoval i schodiště.
    const path = layerPath(s.model.display, stairLayer).map((l) => l.id);
    expect(hiddenLayers(s)).toEqual(
      Object.keys(s.model.display.layers)
        .filter((id) => !path.includes(id))
        .sort(),
    );
    expect(categoryState(s.model.display, s.view, 'stair').visible).toBe(true);
    expect(categoryState(s.model.display, s.view, 'railing').visible).toBe(false);
  });

  it('navrh-hladiny-kategorie 4.4: Skrýt ostatní s vybranou kótou nechá kótu vidět (kategorie Anotace › Kóty i skupina)', () => {
    const c = scene();
    const { s } = c;
    s.selection.only('dimensionIds', [c.dim]);
    hideSelectedLayers(s, true);
    const d = s.model.dimensions[c.dim]!;
    expect(annotationState(s.model.display, s.view, { kind: 'dimension' }, d.annotationLayerId).visible).toBe(
      true,
    );
    expect(categoryState(s.model.display, s.view, 'wall').visible).toBe(false);
  });

  it('navrh-hladiny-kategorie 4.1: Přepnout zobrazené / skryté přepne podkategorie, rodiče nechá vidět', () => {
    const c = scene();
    const { s } = c;
    make(s, 'view.setLayerStates', {
      viewId: s.view.id,
      states: { [layerOf(s, 'railing')]: { visible: false } },
    });
    invertLayers(s);
    expect(categoryState(s.model.display, s.view, 'railing').visible).toBe(true);
    expect(categoryState(s.model.display, s.view, 'stair').visible).toBe(false);
  });

  it('revize 63-1: bez výběru hláška „Nejdřív vyber prvky.“ a vrstvy se nezmění', () => {
    const { s } = scene();
    const before = hiddenLayers(s);
    hideSelectedLayers(s, false);
    expect(s.toasts.at(-1)?.text).toBe('Nejdřív vyber prvky.');
    expect(hiddenLayers(s)).toEqual(before);
  });
});
