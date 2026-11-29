// Schéma krovu v panelu nástroje Trám (K3 bod 5, pokyn uživatele 2026-11-29 – „hezky“ jako průvodce střech):
// nahoře izometrie celého krovu z hranolů (klik na prvek přepne roli a metodu), pod ní obrázek aktivního
// prvku v kontextu s kótami průřezu. Samostatný modul – jde nahradit 3D náhledem generátoru. Kresba
// BeamPicture.tsx, hranoly pictures.ts, projekce iso.ts; barvy jen z tokenů motivu.
import { BEAM_ROLE_NAMES, type BeamRole } from '@bim-light/core';
import { BeamPicture } from './BeamPicture.tsx';
import { overall, picture } from './pictures.ts';

const NAMES: Record<string, string> = { ...BEAM_ROLE_NAMES, wall: 'Zdivo' };

export function BeamSchema({ active, onPick }: { active: BeamRole; onPick: (r: BeamRole) => void }) {
  return (
    <div class="beam-schema" data-testid="beam-schema">
      <BeamPicture
        prisms={overall()}
        active={[active]}
        onPick={(k) => onPick(k as BeamRole)}
        label="Schéma krovu – klikni na prvek"
        names={NAMES}
        class="bp-overall"
        view={{ az: 18, el: 24 }}
      />
      <div class="bp-role">
        <BeamPicture
          prisms={picture(active)}
          active={[active]}
          dims
          label={`${BEAM_ROLE_NAMES[active]} v krovu`}
          testid="beam-role-picture"
          class="bp-detail"
          view={{ az: 125, el: 28 }}
        />
        <span class="bp-caption">{BEAM_ROLE_NAMES[active]}</span>
      </div>
    </div>
  );
}
