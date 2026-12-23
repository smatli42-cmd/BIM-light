// Kopie povrchu a vyčištění nepoužitých vlastních povrchů (docs/maketa-editor-typu-ostatni.md, část 1 a 2.9).
import { findAppearance } from '../../appearance/project.ts';
import { libraryAppearance } from '../../appearance/registry.ts';
import type { Appearance } from '../../appearance/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { freeId, putAppearance } from './shared.ts';
import { appearanceUsages } from './usage.ts';

export const appearanceDuplicate = defineCommand<{ appearanceId: string; name?: string }>({
  name: 'appearance.duplicate',
  label: 'Kopie povrchu',
  description:
    'Zkopíruje povrch (i z knihovny) pod novým názvem do projektu; nikdo ho zatím nepoužívá. Kopii rovnou ' +
    'pro jeden materiál nebo typ úpravy dělá appearance.own. Vrací id kopie.',
  group: 'Povrchy',
  params: S.object(
    {
      appearanceId: { type: 'string', description: 'povrch z appearance.list' },
      name: { type: 'string', description: 'název kopie' },
    },
    ['appearanceId'],
  ),
  run(model, p) {
    const { source: _s, ...a } =
      findAppearance(model.display, p.appearanceId) ??
      fail('not-found', `Povrch ${p.appearanceId} neexistuje`);
    const name = p.name?.trim() || `${a.name} (kopie)`;
    const copy: Appearance = { ...a, id: freeId(model, name), name, version: 1 };
    return { model: putAppearance(model, copy), created: [copy.id] };
  },
});

export const appearancePurgeUnused = defineCommand<Record<string, never>>({
  name: 'appearance.purgeUnused',
  label: 'Vyčistit nepoužité povrchy',
  description:
    'Smaže vlastní povrchy projektu, které nepoužívá žádný materiál, typ úpravy ani přetřená plocha. Povrchy ' +
    'z knihovny zůstanou.',
  group: 'Povrchy',
  params: S.object({}, []),
  run(model) {
    const used = appearanceUsages(model);
    const own = Object.entries(model.display.appearances ?? {});
    const kept = own.filter(([id]) => used.has(id) || libraryAppearance(id));
    if (kept.length === own.length) fail('invalid', 'Žádný nepoužitý vlastní povrch ke smazání');
    return { model: { ...model, display: { ...model.display, appearances: Object.fromEntries(kept) } } };
  },
});

export const APPEARANCE_COPY_COMMANDS = [appearanceDuplicate, appearancePurgeUnused] as const;
