// Dotaz stylů čel (atyp A3c): knihovna stylů projektu (spec, materiály, kdo styl používá) a šablony.
import { FRONT_STYLE_TEMPLATES, frontStyleFieldCount } from '../cabinet/front-style.ts';
import { S } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

function usedBy(m: Model, id: string) {
  return [
    ...Object.values(m.cabinets).map((c) => ({
      cabinetId: c.id,
      name: c.name,
      fields: frontStyleFieldCount(c, id),
    })),
    ...Object.values(m.cabinetTypes).map((t) => ({
      typeId: t.id,
      name: t.name,
      fields: frontStyleFieldCount(t.body, id),
    })),
  ].filter((x) => x.fields > 0);
}

export const frontStyleList = defineQuery<Record<string, never>, unknown>({
  name: 'frontStyle.list',
  label: 'Styly čel',
  description:
    'Styly čel v knihovně projektu: id, name, kind (solid / frame / glass), u frame stile, rail, joint ' +
    '(miter / butt), tenon, profileId a infill (panel / glass / slats s rozměry), materialId; usedBy = ' +
    'skříně a typy skříní s počtem polí čel, která styl mají. templates = šablony pro frontStyle.create. ' +
    'Zápis: frontStyle.create / update / delete, přiřazení cabinet.setFrontStyle.',
  group: 'Nábytek',
  params: S.object({}, []),
  run(m) {
    const styles = Object.values(m.frontStyles).map((s) => ({ ...s, usedBy: usedBy(m, s.id) }));
    const templates = FRONT_STYLE_TEMPLATES.map((t) => ({ key: t.key, name: t.name, kind: t.spec.kind }));
    return { styles, templates };
  },
});
