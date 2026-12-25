// Souhrny sekcí typu okna / dveří (docs/maketa-editor-typu.md, pravidlo 3): co je nastavené, aniž se sekce otevře.
import {
  HANDLE_NAMES,
  liningOf,
  OPERATION_NAMES,
  ROOF_SEAT,
  type GridNode,
  type GridPanel,
  type Model,
  type Reveal,
  type WindowType,
} from '@bim-light/core';
import { mm } from '../../field-picture/drawing.ts';
import { fieldText } from '../../field-picture/NumField.tsx';
import { overlapOf } from '../../window-picture/parts.ts';
import { FLASHINGS, PLACES, PLANES, REVEALS, ROSETTES, SHAPES, nameIn } from './options.ts';

const dot = (parts: readonly (string | false | null | undefined)[]) => parts.filter(Boolean).join(' · ');

/** „otvíravé L“ – strana závěsů jen u křídel, která ji mají. */
export function panelText(p: GridPanel): string {
  const sided = ['turn', 'tilt-turn', 'door', 'slide', 'lift-slide', 'door-slide'].includes(p.op);
  return `${OPERATION_NAMES[p.op]}${sided ? (p.hinge === 'left' ? ' L' : ' P') : ''}`;
}

/** Nejvyšší pole nad oknem nebo dveřmi, kterému se ještě říká nadsvětlík (mm). */
const FANLIGHT = 700;

/** „2 díly se sloupkem: otvíravé L + otvíravě-sklopné P“. */
export function gridText(g: GridNode): string {
  if (g.kind === 'panel') return panelText(g);
  const parts = g.children.map(gridText);
  const n = parts.length;
  const count = `${n} ${n < 5 ? 'díly' : 'dílů'}`;
  // Nízké pole nad zbytkem okna je nadsvětlík (maketa A3); jinak jen díly nad sebou.
  const [top] = g.sizes;
  if (g.dir === 'rows' && n === 2 && top && top <= FANLIGHT) return `nadsvětlík ${parts.join(' · ')}`;
  if (g.dir === 'rows') return `${count} nad sebou: ${parts.join(' · ')}`;
  return `${count} ${g.bar === 0 ? 'se štulpem' : 'se sloupkem'}: ${parts.join(' + ')}`;
}

export const sizeSum = (t: WindowType): string =>
  dot([
    `${mm(t.width)} × ${mm(t.height)}`,
    t.roof ? t.roof.code && `kód ${t.roof.code}` : `parapet ${mm(t.sill)}`,
    t.shape.kind !== 'rect' && nameIn(SHAPES, t.shape.kind),
  ]);

export const frameSum = (t: WindowType): string =>
  dot([
    `${t.frame.materialName} ${mm(t.frame.width)} × ${mm(t.frame.depth)}`.trim(),
    t.kind === 'door' ? `křídlo ${mm(t.door.leaf)}` : `křídlo ${mm(t.frame.sash)}`,
    t.kind === 'door' && (t.door.threshold ? `práh ${mm(t.door.threshold)}` : 'bez prahu'),
  ]);

export function placeSum(t: WindowType): string {
  const { ref, offset } = t.placement;
  const kind = (r: Reveal) => nameIn(REVEALS, r.kind);
  const off = offset ? ` ${offset < 0 ? '−' : '+'} ${mm(Math.abs(offset))}` : '';
  const [side, top] = [overlapOf(t), overlapOf(t, true)];
  const over = `zateplení přes rám ${mm(side)}${top === side ? '' : ` / nahoře ${mm(top)}`}`;
  return dot([
    `${nameIn(PLACES, ref)}${off}`,
    (t.kind === 'window' || top !== side) && (t.frameless ? 'bezrámové' : over),
    !t.frameless && `ostění ${kind(t.reveals.exterior)} / ${kind(t.reveals.interior)}`,
    Object.values(t.revealWrap ?? {}).includes('none') && 'vrstvy se nezalamují',
  ]);
}

export function sillsSum(t: WindowType): string {
  const { inner, outer } = t.sills;
  return dot([
    inner.on ? `vnitřní ${mm(inner.overhang)} / tl. ${fieldText(inner.thickness, 'mm')}` : 'bez vnitřního',
    outer.on ? `vnější ${mm(outer.overhang)}` : 'bez vnějšího',
    t.railing > 0 && `zábradlí ${mm(t.railing)}`,
  ]);
}

const material = (m: Model, id: string | null | undefined, empty: string) =>
  (id ? m.materials[id]?.name : undefined) ?? empty;

export function lintelSum(m: Model, t: WindowType): string {
  const l = t.lintel;
  if (!l?.on) return 'bez překladu';
  return `${material(m, l.materialId, 'železobeton')} ${mm(l.height)} · uložení ${mm(l.bearing)}`;
}

export function roofSum(t: WindowType): string {
  const r = t.roof;
  if (!r) return '';
  return dot([
    r.mount === 'recessed' ? 'zapuštěná' : 'standardní',
    `ryska ${mm(r.seat ?? ROOF_SEAT)}`,
    r.flashing === 'none' ? 'bez lemování' : `lemování ${nameIn(FLASHINGS, r.flashing)}`,
    `${fieldText(r.slopeMin, '°')}–${fieldText(r.slopeMax, '°')}°`,
  ]);
}

export function liningSum(m: Model, t: WindowType): string {
  if (!t.roof) return '';
  const { reveal } = t.roof;
  const l = liningOf(t);
  const lining = l.thickness
    ? `${material(m, l.materialId, 'sádrokarton')} ${fieldText(l.thickness, 'mm')}`
    : 'bez obložení';
  return `nahoře ${nameIn(PLANES, reveal.top)} · dole ${nameIn(PLANES, reveal.bottom)} · ${lining}`;
}

export function hardwareSum(t: WindowType): string {
  const h = t.hardware;
  const hinges = `${h.hinges} ${h.hinges === 1 ? 'závěs' : h.hinges > 1 && h.hinges < 5 ? 'závěsy' : 'závěsů'}`;
  return dot([
    HANDLE_NAMES[h.handle],
    h.handle !== 'none' && h.rosette !== 'none' && nameIn(ROSETTES, h.rosette),
    hinges,
    h.handleHeight > 0 && `klika ${mm(h.handleHeight)}`,
  ]);
}

export const propsSum = (t: WindowType): string =>
  dot([t.props.glazing, t.props.thermal && `Uw ${t.props.thermal}`, t.ifcClass]);
