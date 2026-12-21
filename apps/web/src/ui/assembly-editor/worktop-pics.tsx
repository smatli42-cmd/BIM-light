// Pracovní deska v editoru sestavy (S3, ?flags=sestava-seskupit): kusy desky v čele, půdorysu a řezu (jádro
// assemblyWorktops – soustava sestavy) a hledání desky pod kurzorem. Vybraná deska modře jako společný díl.
import {
  assemblyWorktops,
  type AssemblyWorktop,
  type FurnitureAssembly,
  type Id,
  type Model,
} from '@bim-light/core';
import { flag } from '../../flags.ts';
import { R } from '../cabinet-panel/draw.tsx';
import { toPx, type Place } from '../cabinet-panel/elevation-pic.tsx';
import type { Rect } from '../cabinet-panel/elevation.ts';
import { flat, sharedCls, type AssemblyViewKind } from './assembly-pics.tsx';

/** Desky sestavy pro editor; bez přepínače žádné (dosavadní editor beze změny). */
const memo = new WeakMap<Model, Map<FurnitureAssembly, AssemblyWorktop[]>>();
export function editorWorktops(m: Model, a: FurnitureAssembly): AssemblyWorktop[] {
  if (!flag('sestava-seskupit')) return [];
  let byA = memo.get(m);
  if (!byA) memo.set(m, (byA = new Map()));
  let v = byA.get(a);
  if (!v) byA.set(a, (v = assemblyWorktops(m, a)));
  return v;
}

const cutHits = (d: AssemblyWorktop, cut: number | null) =>
  d.pieces.filter((p) => cut === null || (p.box.x0 < cut && p.box.x1 > cut));

/** Obdélníky desek v rovině pohledu (obálka pohledu). */
export function worktopRects(
  list: readonly AssemblyWorktop[],
  kind: AssemblyViewKind,
  cut: number | null,
): Rect[] {
  return list.flatMap((d) => (kind === 'section' ? cutHits(d, cut) : d.pieces).map((p) => flat(p.box, kind)));
}

/** Deska pod bodem (mm v rovině pohledu) a plocha jejího obdélníku. */
export function worktopAt(
  list: readonly AssemblyWorktop[],
  kind: AssemblyViewKind,
  cut: number | null,
  x: number,
  z: number,
): { id: Id; area: number } | null {
  for (const d of list)
    for (const p of kind === 'section' ? cutHits(d, cut) : d.pieces) {
      const r = flat(p.box, kind);
      if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1)
        return { id: d.worktop.id, area: (r.x1 - r.x0) * (r.z1 - r.z0) };
    }
  return null;
}

export function WorktopPic(p: {
  list: readonly AssemblyWorktop[];
  kind: AssemblyViewKind;
  at: Place;
  sel: readonly Id[];
  cut: number | null;
}) {
  const { at, kind } = p;
  return (
    <>
      {p.list.flatMap((d) => {
        const cls = sharedCls(p.sel.includes(d.worktop.id), false);
        if (kind !== 'plan')
          return (kind === 'section' ? cutHits(d, p.cut) : d.pieces).map((q, i) => (
            <R key={`${d.worktop.id}${i}`} {...toPx(at, flat(q.box, kind))} c={cls} />
          ));
        return d.pieces.map((q, i) => (
          <polygon
            key={`${d.worktop.id}${i}`}
            data-testid="asm-worktop-plan"
            class={cls}
            points={q.ring.map((v) => `${at.x + v.x * at.k},${at.y - v.y * at.k}`).join(' ')}
          />
        ));
      })}
    </>
  );
}
