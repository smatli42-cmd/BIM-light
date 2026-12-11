// Příkazy knihovny povrchů (navrh-povrchove-srafy 4.2, 4.6, 8; pokyn uživatele 2026-12-11): vlastní povrch,
// úprava a smazání. Povrch je čistě grafický (barva, povrchová šrafa ve skutečných mm, odkaz na texturu);
// materiál na něj odkazuje jako na výchozí povrch, přetření plochy ho vybírá přímo.
import { appearanceCopy, appearanceErrors, libraryAppearance } from '../../appearance/registry.ts';
import { withAppearance } from '../../appearance/project.ts';
import {
  APPEARANCE_CATEGORY_KEYS,
  type Appearance,
  type AppearanceCategory,
} from '../../appearance/types.ts';
import { findHatch } from '../../hatch/project.ts';
import { hatchCopy, libraryHatch } from '../../hatch/registry.ts';
import type { Model } from '../../model/types.ts';
import { mapPaint } from '../../surface-pattern/override.ts';
import { slug } from '../hatch/hatch.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

interface Fields {
  name?: string;
  category?: AppearanceCategory;
  color?: string;
  colorRef?: string;
  hatchId?: string | null;
  angle?: number;
  pen?: number;
  lineColor?: string;
}

const COLOR = { type: 'string', pattern: '^#[0-9a-fA-F]{6}$', description: 'barva #rrggbb' } as const;

const FIELDS = {
  name: { type: 'string', description: 'název povrchu (česky, s formátem: „Modřín – prkna svisle 140“)' },
  category: S.enumOf(APPEARANCE_CATEGORY_KEYS, 'kategorie ve stromu (vlastni = Vlastní)'),
  color: COLOR,
  colorRef: { type: 'string', description: 'odkaz na vzorník (RAL 7016, NCS S 2005-Y20R)' },
  hatchId: {
    oneOf: [{ type: 'string' }, { type: 'null' }],
    description: 'modelová šrafa z hatch.list (units model, formát v mm skutečnosti), null = jen barva',
  },
  angle: S.number('natočení vzoru v rovině plochy (°)', { minimum: -360, maximum: 360 }),
  pen: { type: 'integer', minimum: 1, maximum: 7, description: 'pero čar vzoru (chybí = podle stylu)' },
  lineColor: COLOR,
} as const;

/** Uloží povrch do projektu po kontrole (a kopii jeho šrafy z knihovny). */
function putAppearance(model: Model, a: Appearance): Model {
  const hatch = (id: string) => findHatch(model.display, id)?.units === 'model';
  const errors = appearanceErrors({ ...a, color: a.color.toLowerCase() }, hatch);
  if (errors.length) fail('invalid', errors.join('; '));
  let display = { ...model.display, appearances: { ...model.display.appearances, [a.id]: a } };
  const lib = a.hatchId && !display.hatches[a.hatchId] ? libraryHatch(a.hatchId) : undefined;
  if (lib) display = { ...display, hatches: { ...display.hatches, [lib.id]: hatchCopy(lib) } };
  return { ...model, display };
}

const freeId = (model: Model, name: string): string => {
  const base = `povrch.${slug(name)}`;
  let id = base;
  for (let i = 2; model.display.appearances?.[id] || libraryAppearance(id); i++) id = `${base}-${i}`;
  return id;
};

const lower = <T extends Fields>(p: T): T => ({
  ...p,
  ...(p.color && { color: p.color.toLowerCase() }),
  ...(p.lineColor && { lineColor: p.lineColor.toLowerCase() }),
});

export const appearanceCreate = defineCommand<Fields & { name: string; color: string }>({
  name: 'appearance.create',
  label: 'Nový povrch',
  description:
    'Vytvoří vlastní povrch v knihovně povrchů projektu a vrátí jeho id. Povrch je jen grafika: barva, ' +
    'povrchová šrafa (modelová šrafa z hatch.list, např. hatch.prkna-140) s natočením a pero. Použij ho jako ' +
    'výchozí povrch materiálu (material.update › appearanceId) nebo k přetření plochy (surface.paint).',
  group: 'Povrchy',
  params: S.object(FIELDS, ['name', 'color']),
  run(model, p) {
    const a: Appearance = {
      id: freeId(model, p.name),
      category: 'vlastni',
      hatchId: null,
      angle: 0,
      version: 1,
      ...lower(p),
    };
    return { model: putAppearance(model, a), created: [a.id] };
  },
});

export const appearanceUpdate = defineCommand<Fields & { appearanceId: string }>({
  name: 'appearance.update',
  label: 'Upravit povrch',
  description:
    'Změní povrch (jen zadané pole). Povrch z knihovny se nejdřív zkopíruje do projektu. Změna se projeví ' +
    'u všech materiálů a přetřených ploch, které ho používají.',
  group: 'Povrchy',
  params: S.object({ appearanceId: { type: 'string', description: 'id z appearance.list' }, ...FIELDS }, [
    'appearanceId',
  ]),
  run(model, { appearanceId, ...p }) {
    const lib = libraryAppearance(appearanceId);
    const a =
      model.display.appearances?.[appearanceId] ??
      (lib && appearanceCopy(lib)) ??
      fail('not-found', `Povrch ${appearanceId} neexistuje`);
    return { model: putAppearance(model, { ...a, ...lower(p) }) };
  },
});

type Usage = { materials: number; faces: number };

/** Použití všech povrchů jedním průchodem modelu (dotaz appearance.list – kontrola rozdílu). */
export function appearanceUsages(model: Model): Map<string, Usage> {
  const out = new Map<string, Usage>();
  const at = (id: string) => out.get(id) ?? (out.set(id, { materials: 0, faces: 0 }).get(id) as Usage);
  for (const m of Object.values(model.materials)) if (m.appearanceId) at(m.appearanceId).materials++;
  for (const e of Object.values(model.elements))
    for (const s of Object.values(e.surfaces ?? {})) if (s.appearanceId) at(s.appearanceId).faces++;
  return out;
}

/** Kolik materiálů a přetřených ploch povrch používá. */
export const appearanceUsage = (model: Model, id: string): Usage =>
  appearanceUsages(model).get(id) ?? { materials: 0, faces: 0 };

export const appearanceDelete = defineCommand<{ appearanceId: string; replacementId?: string }>({
  name: 'appearance.delete',
  label: 'Smazat povrch',
  description:
    'Smaže povrch z projektu. Používá-li ho materiál nebo přetřená plocha, je nutná náhrada (replacementId), ' +
    'jinak se smazání odmítne. Kopie povrchu z knihovny se smaže bez náhrady – vrátí se podoba z knihovny.',
  group: 'Povrchy',
  params: S.object({ appearanceId: { type: 'string' }, replacementId: { type: 'string' } }, ['appearanceId']),
  run(model, p) {
    if (!model.display.appearances?.[p.appearanceId])
      fail('not-found', `Povrch ${p.appearanceId} v projektu není (knihovní povrch smazat nejde)`);
    const use = appearanceUsage(model, p.appearanceId);
    const fromLib = !!libraryAppearance(p.appearanceId);
    if (!p.replacementId && !fromLib && use.materials + use.faces > 0)
      fail('invalid', `Povrch používá ${use.materials} materiálů a ${use.faces} ploch; zvol náhradu`);
    if (p.replacementId === p.appearanceId) fail('invalid', 'Náhrada musí být jiný povrch');
    const { [p.appearanceId]: _gone, ...rest } = model.display.appearances;
    let m: Model = { ...model, display: { ...model.display, appearances: rest } };
    const to = p.replacementId;
    if (to) {
      m = { ...m, display: withAppearance(m.display, to) ?? fail('not-found', `Povrch ${to} neexistuje`) };
      const materials = Object.fromEntries(
        Object.values(m.materials).map((x) => [
          x.id,
          x.appearanceId === p.appearanceId ? { ...x, appearanceId: to } : x,
        ]),
      );
      m = mapPaint({ ...m, materials }, (id) => (id === p.appearanceId ? to : id));
    }
    return { model: m };
  },
});

export const APPEARANCE_COMMANDS = [appearanceCreate, appearanceUpdate, appearanceDelete] as const;
