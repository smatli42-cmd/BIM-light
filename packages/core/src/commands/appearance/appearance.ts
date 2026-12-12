// Příkazy knihovny povrchů (navrh-povrchove-srafy 4.2, 4.6, 8; pokyn uživatele 2026-12-11): vlastní povrch,
// úprava a smazání. Povrch je čistě grafický (barva, odstín, povrchová šrafa ve skutečných mm s formátem,
// odkaz na texturu); materiál na něj odkazuje jako na výchozí povrch, typ úpravy povrchu (obklad) jako na svůj
// vzhled a formát dlaždic (Rozhodl Code 24), přetření plochy ho vybírá přímo.
import { appearanceCopy, libraryAppearance } from '../../appearance/registry.ts';
import { withAppearance } from '../../appearance/project.ts';
import { APPEARANCE_CATEGORY_KEYS, type Appearance } from '../../appearance/types.ts';
import { TILE_BONDS } from '../../covering/types.ts';
import type { Model } from '../../model/types.ts';
import { mapPaint } from '../../surface-pattern/override.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { APPEARANCE_OWN_COMMANDS } from './own.ts';
import { freeId, keepTiles, lower, putAppearance, shadeOf, sized, type Fields } from './shared.ts';

const COLOR = { type: 'string', pattern: '^#[0-9a-fA-F]{6}$', description: 'barva #rrggbb' } as const;

const FIELDS = {
  name: { type: 'string', description: 'název povrchu (česky, s formátem: „Modřín – prkna svisle 140“)' },
  category: S.enumOf(APPEARANCE_CATEGORY_KEYS, 'kategorie ve stromu (vlastni = Vlastní)'),
  color: COLOR,
  colorRef: {
    type: 'string',
    description: 'kód odstínu NCS / RAL (RAL 7016, NCS S 2005-Y20R), prázdný = žádný',
  },
  hatchId: {
    oneOf: [{ type: 'string' }, { type: 'null' }],
    description: 'modelová šrafa z hatch.list (units model, formát v mm skutečnosti), null = jen barva',
  },
  angle: S.number('natočení vzoru v rovině plochy (°)', { minimum: -360, maximum: 360 }),
  pen: { type: 'integer', minimum: 1, maximum: 7, description: 'pero čar vzoru (chybí = podle stylu)' },
  lineColor: { ...COLOR, description: 'barva čar vzoru a spár #rrggbb' },
  format: {
    oneOf: [
      S.object(
        {
          width: S.number('šířka dílce (mm; u kazetového podhledu rastr profilů)', { minimum: 1 }),
          height: S.number('výška dílce (mm)', { minimum: 1 }),
          joint: S.number('spára (mm; u podhledu šířka profilu)', { minimum: 0 }),
          bond: S.enumOf(TILE_BONDS, 'vazba řad: stack = na střih, half = na půl, third = na třetinu'),
        },
        [],
      ),
      { type: 'null' },
    ],
    description:
      'formát dílce (jen šrafa s dílcem – module v hatch.list): jen měněná pole; null = rozměr šrafy. ' +
      'Obklad, dlažba i spárořez úpravy povrchu mají tento formát',
  },
  scale: {
    oneOf: [
      S.number('měřítko roztečí čárové šrafy (1 = jako šrafa)', { minimum: 0.05, maximum: 50 }),
      { type: 'null' },
    ],
    description: 'měřítko roztečí (jen šrafa bez dílce – plech, omítka); null = 1',
  },
} as const;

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
    const { format: _f, scale: _s, ...plain } = lower(p);
    const base: Appearance = {
      id: freeId(model, p.name),
      category: 'vlastni',
      hatchId: null,
      angle: 0,
      version: 1,
      ...plain,
    };
    const a = shadeOf(sized(model, base, p));
    return { model: putAppearance(model, a), created: [a.id] };
  },
});

export const appearanceUpdate = defineCommand<Fields & { appearanceId: string }>({
  name: 'appearance.update',
  label: 'Upravit povrch',
  description:
    'Změní povrch (jen zadané pole): barvu, odstín, šrafu, formát dílce (format), měřítko čárové šrafy, ' +
    'natočení. Povrch z knihovny se nejdřív zkopíruje do projektu. Změna se projeví u všech materiálů, typů ' +
    'úprav (obklad, dlažba – i spárořez) a přetřených ploch, které ho používají; jen pro jeden materiál nebo ' +
    'typ nejdřív appearance.own.',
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
    const { format: _f, scale: _s, ...plain } = lower(p);
    return { model: keepTiles(model, putAppearance(model, shadeOf(sized(model, { ...a, ...plain }, p)))) };
  },
});

type Usage = { materials: number; types: number; faces: number };

/** Použití všech povrchů jedním průchodem modelu (dotaz appearance.list – kontrola rozdílu). */
export function appearanceUsages(model: Model): Map<string, Usage> {
  const out = new Map<string, Usage>();
  const at = (id: string) =>
    out.get(id) ?? (out.set(id, { materials: 0, types: 0, faces: 0 }).get(id) as Usage);
  for (const m of Object.values(model.materials)) if (m.appearanceId) at(m.appearanceId).materials++;
  for (const t of Object.values(model.coveringTypes)) if (t.appearanceId) at(t.appearanceId).types++;
  for (const e of Object.values(model.elements))
    for (const s of Object.values(e.surfaces ?? {})) if (s.appearanceId) at(s.appearanceId).faces++;
  return out;
}

/** Kolik materiálů, typů úprav a přetřených ploch povrch používá. */
export const appearanceUsage = (model: Model, id: string): Usage =>
  appearanceUsages(model).get(id) ?? { materials: 0, types: 0, faces: 0 };

export const appearanceDelete = defineCommand<{ appearanceId: string; replacementId?: string }>({
  name: 'appearance.delete',
  label: 'Smazat povrch',
  description:
    'Smaže povrch z projektu. Používá-li ho materiál, typ úpravy nebo přetřená plocha, je nutná náhrada ' +
    '(replacementId), ' +
    'jinak se smazání odmítne. Kopie povrchu z knihovny se smaže bez náhrady – vrátí se podoba z knihovny.',
  group: 'Povrchy',
  params: S.object({ appearanceId: { type: 'string' }, replacementId: { type: 'string' } }, ['appearanceId']),
  run(model, p) {
    if (!model.display.appearances?.[p.appearanceId])
      fail('not-found', `Povrch ${p.appearanceId} v projektu není (knihovní povrch smazat nejde)`);
    const use = appearanceUsage(model, p.appearanceId);
    const fromLib = !!libraryAppearance(p.appearanceId);
    if (!p.replacementId && !fromLib && use.materials + use.types + use.faces > 0)
      fail(
        'invalid',
        `Povrch používá ${use.materials} materiálů, ${use.types} typů úprav a ${use.faces} ploch; zvol náhradu`,
      );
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
      const coveringTypes = Object.fromEntries(
        Object.values(m.coveringTypes).map((x) => [
          x.id,
          x.appearanceId === p.appearanceId ? { ...x, appearanceId: to } : x,
        ]),
      );
      m = mapPaint({ ...m, materials, coveringTypes }, (id) => (id === p.appearanceId ? to : id));
    }
    return { model: keepTiles(model, m) };
  },
});

export const APPEARANCE_COMMANDS = [
  appearanceCreate,
  appearanceUpdate,
  appearanceDelete,
  ...APPEARANCE_OWN_COMMANDS,
] as const;
