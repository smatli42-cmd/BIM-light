// Použít profil (ED5, STAV-editor-2d Rozhodl Code 51): obrys z kresby bloku Editoru 2D se zkontroluje
// (uzavřený, bez křížení, otvory uvnitř) a uloží do profilu i do kopií u šatních tyčí. Chyba = česká hláška
// s místem; profil pak zůstane v předchozím tvaru. Hotovo v okně Editoru 2D ho spouští samo.
import { profileCheck } from '../../profile/block.ts';
import { blockOf2D } from '../block/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { GROUP, profileOf, putProfile } from './shared.ts';

export const profileApply = defineCommand<{ profileId: string }>({
  name: 'profile.apply',
  label: 'Použít profil',
  description:
    'Uloží obrys kresleného profilu z kresby jeho bloku (Editor 2D): čáry, oblouky, kružnice a křivky (ne ' +
    'pomocné, texty, kóty, šrafy) se spojí do uzavřených obrysů (konce do 0,1 mm); největší je vnější, ostatní ' +
    'otvory. Chyba (volný konec, mezera, křížení, tvar mimo obrys) vrátí hlášku s místem [x; y] a profil se ' +
    'nezmění. Kontrolu bez zápisu ukáže profile.list › profile.check.',
  group: GROUP,
  params: S.object({ profileId: S.id }, ['profileId']),
  run(model, p) {
    const prof = profileOf(model, p.profileId);
    if (prof.shape.kind !== 'drawn') return { model };
    const r = profileCheck(model, prof);
    if (!r?.ok) fail('invalid', (r?.issues ?? []).map((i) => i.message).join('; '));
    const b = blockOf2D(model, prof.shape.blockId);
    const shape = { ...prof.shape, contour: r.contour };
    return { model: putProfile(model, { ...prof, shape, origin: b.base }) };
  },
});
