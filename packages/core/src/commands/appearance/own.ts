// Vlastní povrch jednoho materiálu nebo typu úpravy (Rozhodl Code 26, 27; pokyn uživatele 2026-12-12):
// „Vlastní kopie“ zkopíruje sdílený povrch a přepojí na něj jen jeden materiál nebo typ úpravy, „Vytvořit
// povrch“ dá materiálu bez povrchu povrch z jeho barvy. Obojí jeden příkaz = jeden krok Zpět.
import { findAppearance } from '../../appearance/project.ts';
import type { Appearance } from '../../appearance/types.ts';
import type { Model } from '../../model/types.ts';
import { materialOf, putMaterial } from '../material/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { freeId, putAppearance } from './shared.ts';

type Holder = { materialId?: string; coveringTypeId?: string };

/** Název a přepojení držitele povrchu (materiál nebo typ úpravy). */
function holderOf(model: Model, p: Holder): { name: string; link: (m: Model, id: string) => Model } {
  if (!!p.materialId === !!p.coveringTypeId) fail('invalid', 'Zadej materialId, nebo coveringTypeId');
  if (p.materialId) {
    const mat = materialOf(model, p.materialId);
    return { name: mat.name, link: (m, id) => putMaterial(m, { ...mat, appearanceId: id }) };
  }
  const id = p.coveringTypeId as string;
  const t = model.coveringTypes[id] ?? fail('not-found', `Typ úpravy ${id} neexistuje`);
  return {
    name: t.name,
    link: (m, look) => ({ ...m, coveringTypes: { ...m.coveringTypes, [id]: { ...t, appearanceId: look } } }),
  };
}

export const appearanceOwn = defineCommand<Holder & { appearanceId: string }>({
  name: 'appearance.own',
  label: 'Vlastní kopie povrchu',
  description:
    'Zkopíruje povrch (i z knihovny) pod novým id a přepojí na kopii jen jeden materiál (materialId) nebo ' +
    'typ úpravy (coveringTypeId); ostatní, kdo povrch sdílí, se nezmění. Použij před appearance.update, ' +
    'když má změna platit jen pro jeden materiál nebo typ. Vrací id kopie.',
  group: 'Povrchy',
  params: S.object(
    {
      appearanceId: { type: 'string', description: 'povrch z appearance.list' },
      materialId: S.id,
      coveringTypeId: S.id,
    },
    ['appearanceId'],
  ),
  run(model, p) {
    const holder = holderOf(model, p);
    const a =
      findAppearance(model.display, p.appearanceId) ??
      fail('not-found', `Povrch ${p.appearanceId} neexistuje`);
    const { source: _s, ...rest } = a;
    const name = `${a.name} (${holder.name})`;
    const copy: Appearance = { ...rest, id: freeId(model, name), name, version: 1 };
    return { model: holder.link(putAppearance(model, copy), copy.id), created: [copy.id] };
  },
});

export const appearanceFromMaterial = defineCommand<{ materialId: string }>({
  name: 'appearance.fromMaterial',
  label: 'Vytvořit povrch materiálu',
  description:
    'Materiálu bez výchozího povrchu vytvoří vlastní povrch z jeho barvy (jen barva, bez šrafy) a nastaví ho ' +
    'jako výchozí povrch; barvu, šrafu a formát pak mění appearance.update. Vrací id povrchu.',
  group: 'Povrchy',
  params: S.object({ materialId: S.id }, ['materialId']),
  run(model, p) {
    const mat = materialOf(model, p.materialId);
    if (mat.appearanceId)
      fail('invalid', `Materiál „${mat.name}“ už povrch má (vlastní kopie: appearance.own)`);
    const a: Appearance = {
      id: freeId(model, mat.name),
      name: mat.name,
      category: 'vlastni',
      color: mat.color,
      hatchId: null,
      angle: 0,
      version: 1,
    };
    return { model: putMaterial(putAppearance(model, a), { ...mat, appearanceId: a.id }), created: [a.id] };
  },
});

export const APPEARANCE_OWN_COMMANDS = [appearanceOwn, appearanceFromMaterial] as const;
