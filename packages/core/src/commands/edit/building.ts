// Příkaz building.transform (návrhy 30. 12., B2): otočí nebo posune celý dům bez vybírání. Osazení domu na
// pozemek jinak vyžaduje vybrat všechna podlaží i skryté prvky a odemknout zamčené.
import { roomTiling } from '../../covering/tiles.ts';
import type { Vec2 } from '../../geometry/index.ts';
import { compose, isTranslation, rotationAbout } from '../../group/placement.ts';
import { translation } from '../../group/copy.ts';
import type { Model } from '../../model/types.ts';
import { ELEMENT_KINDS } from '../../rules/cross-rules.ts';
import { itemsOfKind } from '../../rules/items.ts';
import { transformBuilding } from '../../transform/whole-building.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

interface Params {
  angleDeg?: number;
  center?: Vec2;
  vector?: Vec2;
}

/** Je co otáčet? Řezy a pohledy samy dům netvoří. */
const isEmpty = (m: Model) => ELEMENT_KINDS.every((k) => k === 'section' || !itemsOfKind(m, k).length);

/** Směr spár podlahy drží typ povrchu v osách půdorysu, s domem se neotočí (transform/turn-origins.ts). */
const tiledFloor = (m: Model) =>
  Object.values(m.rooms).some((r) => roomTiling(m, r).some((x) => x.surface.place === 'floor'));

function notes(m: Model, turned: boolean): string[] {
  const around = Object.values(m.sections).some((s) => s.auto && !s.auto.locked);
  const crops =
    Object.values(m.views).some((v) => v.crop && v.kind !== 'site') ||
    Object.values(m.views3d).some((v) => v.sectionBox) ||
    Object.values(m.sheets).some((s) => s.drawings.some((d) => d.crop && d.source.kind === 'view'));
  return [
    `Celý dům je ${turned ? 'otočený' : 'posunutý'}. Terén, pozemky, sítě a natočení projektu zůstaly na místě.`,
    ...(turned && around
      ? ['Pohledy kolem domu se otočily s ním; když dům zvětšíš, jejich čáry posuň ručně.']
      : []),
    ...(turned && crops ? ['Výřezy půdorysů a 3D se zvětšily, aby se do nich otočený dům vešel.'] : []),
    ...(turned && tiledFloor(m)
      ? ['Spáry dlažby drží směr z typu povrchu. Natočíš je v Editoru povrchů: Natočení.']
      : []),
  ];
}

export const buildingTransform = defineCommand<Params>({
  name: 'building.transform',
  label: 'Otočit nebo posunout celý dům',
  description:
    'Otočí a/nebo posune celý dům bez výběru: všechny prvky všech podlaží i skryté a zamčené, řezy, pohledy ' +
    'kolem domu, kóty, 2D kresbu, skupiny, výřezy a kamery pohledů. angleDeg = ° proti směru hodin kolem center ' +
    '{x, y} mm (výchozí 0; 0), vector = posun {x, y} mm (po otočení). Terén, pozemky, sítě a natočení projektu ' +
    '(project.setGeoreference) stojí. Id zůstanou. Vybrané prvky otáčí selection.transform.',
  group: 'Úpravy',
  icon: 'rotate',
  params: S.object({ angleDeg: S.number('stupně'), center: S.point, vector: S.point }, []),
  run(model, p, ctx) {
    const turn = rotationAbout(p.center ?? { x: 0, y: 0 }, p.angleDeg ?? 0);
    const t = compose(translation({ ...(p.vector ?? { x: 0, y: 0 }), z: 0 }), turn);
    if (isTranslation(t) && Math.hypot(t.x, t.y) < 1e-6)
      fail('invalid', 'Zadej úhel nebo posun, který není nulový');
    if (isEmpty(model)) fail('invalid', 'V projektu není žádný prvek domu');
    return { model: transformBuilding(model, t, ctx), notes: notes(model, !isTranslation(t)) };
  },
});
