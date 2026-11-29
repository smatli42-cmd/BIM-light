// Dotazy pro přesun a kopii výběru (pravidla-interakce: Přesun a kopie s pomocnou čarou): úchyty vybraných
// prvků (body, ke kterým se přichytí základní a cílový bod) a vektor posunu zadaný dvěma body v okně řezu.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { pickSelection, SELECTION_HELP, SELECTION_PROPS } from '../commands/edit/move-copy.ts';
import type { Model } from '../model/types.ts';
import { selectionGrips } from '../transform/registry.ts';
import { sectionMoveVector } from '../transform/section-vector.ts';
import type { SelectionIds } from '../transform/types.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;

export const selectionGripsQuery = defineQuery<SelectionIds, unknown>({
  name: 'selection.grips',
  label: 'Úchyty výběru',
  description:
    'Úchyty vybraných prvků {id, kind, point {x, y, z}} (rohy, konce, středy; z nad podlažím) – základní ' +
    'body pro selection.move / selection.copy (vektor = cíl − základní bod). ' +
    SELECTION_HELP,
  group: 'Úpravy',
  params: S.object(SELECTION_PROPS, []),
  run: (m: Model, p) =>
    selectionGrips(m, pickSelection(p)).map((g) => ({
      ...g,
      point: { x: r1(g.point.x), y: r1(g.point.y), z: r1(g.point.z) },
    })),
});

const UZ = S.object({ u: S.number('mm po výkrese'), z: S.number('výška nad ±0,000 (mm)') }, ['u', 'z']);

export const sectionMoveVectorQuery = defineQuery<
  { sectionId: string; from: { u: number; z: number }; to: { u: number; z: number } },
  unknown
>({
  name: 'section.moveVector',
  label: 'Vektor posunu v řezu',
  description:
    'Vektor posunu {x, y, z} (mm) mezi dvěma body výkresu řezu (u, z): leží v rovině řezu, kolmo k řezu je ' +
    'nulový. Pro selection.move / selection.copy / selection.copyArray zadávané v řezu.',
  group: 'Úpravy',
  params: S.object({ sectionId: S.id, from: UZ, to: UZ }, ['sectionId', 'from', 'to']),
  run: (m: Model, p) => {
    const s = m.sections[p.sectionId] ?? fail('not-found', `Řez ${p.sectionId} neexistuje`);
    return sectionMoveVector(m, s, { x: p.from.u, y: p.from.z }, { x: p.to.u, y: p.to.z });
  },
});
