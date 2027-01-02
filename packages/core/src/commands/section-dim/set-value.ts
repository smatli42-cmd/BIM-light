// Změna čísla kóty v řezu (připomínka uživatele 2026-11-29: „krovy by měly jít okótovat, teď nemůžu prvky
// dát tam, kam potřebuji“; základ 25 a pravidla-interakce kóty 1, 9 jako v půdorysu): kóta se nastaví posunem
// trámu jednoho odkazu – svislá kóta trám zvedne / spustí, vodorovná ho posune po výkrese (ve směru řezu).
// Pohne se vybraný trám (moveRef), jinak trám odkazu b (druhý kliknutý), není-li trámem, pak trám odkazu a.
// Ruční posun jako beam.move: zruší uložené umístění a zamkne trám z generátoru.
import { sectionToModel } from '../../beam/section-points.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import type { SectionDimension, SectionDimRef } from '../../section-dim/types.ts';
import { isAlong } from '../../section-dim/along.ts';
import { sectionDimValue, sectionRefCoord } from '../../section-dim/points.ts';
import type { Section } from '../../section/types.ts';
import { movedBeams } from '../beam/edit.ts';
import { beamOf } from '../beam/shared.ts';
import { S } from '../schema.ts';
import { sectionOf } from '../section/section.ts';
import { CommandFailure, defineCommand, fail } from '../types.ts';

const refId = (r: SectionDimRef): Id | null => (r.kind === 'side' || r.kind === 'edge' ? r.elementId : null);

/** Trám, který se hýbe: zvolený odkaz, jinak b, jinak a (jen trámy). */
function moverOf(m: Model, d: SectionDimension, pick?: 'a' | 'b'): Id {
  const isBeam = (r: SectionDimRef) => {
    const id = refId(r);
    return id && m.elements[id]?.category === 'beam' ? id : null;
  };
  const order = pick ? [d[pick]] : [d.b, d.a];
  const id = order.map(isBeam).find((x) => x);
  return id ?? fail('invalid', 'Číslem kóty v řezu jde zatím posunout jen trám (kóta k trámu)');
}

/** Jednotkový směr +u výkresu v půdorysu v místě u. */
function uDir(m: Model, s: Section, u: number) {
  const [p, q] = [sectionToModel(m, s, { x: u, y: 0 }), sectionToModel(m, s, { x: u + 10, y: 0 })];
  const l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
  return { x: (q.x - p.x) / l, y: (q.y - p.y) / l };
}

export const sectionDimSetValue = defineCommand<{ dimId: Id; value: number; moveRef?: 'a' | 'b' }>({
  name: 'sectionDim.setValue',
  label: 'Změnit číslo kóty v řezu',
  description:
    'Nastaví hodnotu kóty v řezu (mm) posunem trámu jednoho odkazu: svislá kóta trám zvedne / spustí, ' +
    'vodorovná ho posune ve směru řezu. moveRef = a / b (který odkaz se hýbe; výchozí b, není-li to trám, ' +
    'pak a). Jako ruční posun zruší uložené umístění trámu. Zamčená kóta se změnit nedá.',
  group: 'Kóta',
  params: S.object(
    {
      dimId: S.id,
      value: S.number('mm', { exclusiveMinimum: 0 }),
      moveRef: S.enumOf(['a', 'b'], 'který odkaz kóty se hýbe'),
    },
    ['dimId', 'value'],
  ),
  run(model, p) {
    const d = model.sectionDims[p.dimId] ?? fail('not-found', `Kóta v řezu ${p.dimId} neexistuje`);
    if (d.locked) fail('lock-violation', 'Kóta je zamčená');
    if (isAlong(d)) fail('invalid', 'Délka po šikmině se mění na střeše nebo trámu, ne číslem kóty');
    const s = sectionOf(model, d.sectionId);
    const now = sectionDimValue(model, s, d) ?? fail('not-found', 'Kótovaný prvek v řezu není');
    const beam = beamOf(model, moverOf(model, d, p.moveRef));
    const delta = p.value - now;
    const vertical = d.orientation === 'vertical';
    const dir = vertical ? null : uDir(model, s, sectionRefCoord(model, s, d.a, d.orientation) ?? 0);
    const tries = [delta, -delta].map((k) => {
      const v = dir ? { x: dir.x * k, y: dir.y * k } : { x: 0, y: 0, z: k };
      try {
        const m = putElements(model, movedBeams([beam], v));
        return { m, err: Math.abs((sectionDimValue(m, s, d) ?? Infinity) - p.value) };
      } catch (e) {
        if (e instanceof CommandFailure) return null;
        throw e;
      }
    });
    const best = tries.filter((t) => t !== null).sort((x, y) => x.err - y.err)[0];
    if (!best || best.err > 1) fail('invalid', 'Hodnotu kóty nelze posunem trámu nastavit');
    return { model: best.m };
  },
});
