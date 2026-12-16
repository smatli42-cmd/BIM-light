// Pole parametrů lamelových obkladů pro AI (atyp A3d, navrh-atyp-a3d kap. 4): hostitel, profil, výška,
// odsazení, rozmístění, podklad, nákup, materiál.
import { BACKING_KINDS } from '../../cabinet/slat-clad.ts';
import { BOARD_ROLES } from '../../cabinet/types.ts';
import { SLAT_JUSTIFY, SLAT_LAYOUT_KINDS } from '../../geometry/slat-layout.ts';
import { S, type JsonSchema } from '../schema.ts';
import { BENT_PATH_FIELDS } from './bent-path.ts';
import { TEMPLATE_PARAM } from './profile-pick.ts';

const HOST: JsonSchema = S.object(
  {
    kind: S.enumOf(
      ['bent', 'board', 'path'],
      'bent = ohýbaná deska (vnější líc), board = líc rovné desky, path = dráha',
    ),
    id: { type: 'string', description: 'bent: id ohýbané desky (o1); board: id svislého dílce (d5)' },
    face: S.enumOf(['front', 'back'], 'board: front = líc k −y (čelo) / −x (bok), back = opačný'),
    ...BENT_PATH_FIELDS,
  },
  ['kind'],
);

export const FIELDS: Record<string, JsonSchema> = {
  host: HOST,
  profileId: { ...S.id, description: 'průřez lamely z profile.list' },
  template: {
    ...TEMPLATE_PARAM,
    description: 'místo profileId šablona (výchozí lamela-27x13; lamela-40x20, pulkulata-30)',
  },
  name: { type: 'string', description: 'název (výchozí „lamely“)' },
  role: S.enumOf(BOARD_ROLES, 'role pro materiál a dekor lamel (výchozí panel)'),
  z: S.number('spodek lamel od spodku skříně (mm); výchozí podle hostitele'),
  height: S.number('délka lamel (mm); výchozí výška hostitele', { minimum: 1 }),
  from: S.number('odsazení od začátku dráhy (mm)', { minimum: 0 }),
  to: S.number('odsazení od konce dráhy (mm)', { minimum: 0 }),
  layout: S.object(
    {
      kind: S.enumOf(
        SLAT_LAYOUT_KINDS,
        'pitch = pevná rozteč, count = pevný počet, maxPitch = největší rozteč',
      ),
      value: S.number('rozteč (mm) nebo počet', { minimum: 0 }),
      justify: S.enumOf(SLAT_JUSTIFY, 'pevná rozteč: zarovnání start / center (výchozí) / end'),
    },
    [],
  ),
  backing: {
    oneOf: [
      S.object(
        {
          kind: S.enumOf(BACKING_KINDS, 'felt = filc (výchozí), board = deska'),
          thickness: S.number('tloušťka podkladu (mm), výchozí 9', { minimum: 0 }),
          materialId: {
            oneOf: [S.id, { type: 'null' }],
            description: 'materiál; chybí = filc akustický černý',
          },
        },
        [],
      ),
      { type: 'null' },
    ],
    description: 'podklad mezi hostitelem a lamelami; null = bez podkladu; výchozí filc 9 mm',
  },
  supply: {
    oneOf: [
      S.object({ kind: S.enumOf(['slats'], 'pruty'), stock: S.number('délka prutu (mm)', { minimum: 1 }) }, [
        'kind',
        'stock',
      ]),
      S.object(
        {
          kind: S.enumOf(['panels'], 'panely na filcu'),
          width: S.number('šířka panelu (mm)', { minimum: 1 }),
          length: S.number('délka panelu (mm)', { minimum: 1 }),
        },
        ['kind', 'width', 'length'],
      ),
      { type: 'null' },
    ],
    description: 'nákup: pruty nebo panely (výpis spočítá kusy); null = bez',
  },
  materialId: { oneOf: [S.id, { type: 'null' }], description: 'materiál lamel, null = podle role' },
};
