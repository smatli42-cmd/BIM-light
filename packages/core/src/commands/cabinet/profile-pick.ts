// Profil z parametru příkazu skříně (atyp A3b, nález kontroly rozdílu): profileId z knihovny projektu, nebo
// template = šablona – použije profil projektu z téže šablony, jinak ho založí ve stejném příkazu (jeden krok
// Zpět; když příkaz selže, profil nepřibude).
import { PROFILE_TEMPLATES } from '../../profile/templates.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail, type CommandContext } from '../types.ts';
import { profileCreate } from '../profile/library.ts';

export const TEMPLATE_PARAM: JsonSchema = S.enumOf(
  PROFILE_TEMPLATES.map((t) => t.key),
  'místo profileId šablona profilu (profil projektu z ní se použije, nebo založí)',
);

/** Model a id profilu: zadaný, nebo ze šablony. */
export function pickProfile(
  model: Model,
  p: { profileId?: string | null; template?: string },
  ctx: CommandContext,
): { model: Model; id: string } {
  if (p.profileId) return { model, id: p.profileId };
  if (!p.template) fail('invalid', 'Zadej profileId (profile.list), nebo template');
  const have = Object.values(model.profiles).find((x) => x.source?.itemId === p.template);
  if (have) return { model, id: have.id };
  const r = profileCreate.run(model, { template: p.template }, ctx);
  return { model: r.model, id: r.created?.[0] as string };
}
