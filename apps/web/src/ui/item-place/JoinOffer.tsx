// Skříně kolem mezery nejsou v jedné sestavě: nabídka je spojit a sedák nebo opěrák vložit (interaction/gap-join.ts).
import type { Id } from '@bim-light/core';
import { acceptJoin, dismissJoin } from '../../interaction/gap-join.ts';
import { placeStateOf } from '../../session/item-place-tool.ts';
import type { Session } from '../../session/session.ts';
import { cabinetName } from './face-names.ts';

export function JoinOffer({ s, id }: { s: Session; id: Id }) {
  const gap = placeStateOf(id)?.join;
  if (!gap) return null;
  const [a, b] = gap.cabinets.map((x) => s.model.cabinets[x]);
  if (!a || !b) return null;
  return (
    <div class="join-offer" role="alertdialog" aria-label="Spojit kusy do sestavy" data-testid="join-offer">
      <p>
        <b>{cabinetName(a)}</b> a <b>{cabinetName(b)}</b> nejsou v jedné nábytkové sestavě. Čalounění mezi
        nimi patří sestavě.
      </p>
      <button
        type="button"
        class="btn btn-sm btn-primary"
        data-testid="join-accept"
        onClick={() => acceptJoin(s, id)}
      >
        Spojit a vložit
      </button>
      <button type="button" class="btn btn-sm" data-testid="join-dismiss" onClick={() => dismissJoin(s, id)}>
        Zpět
      </button>
    </div>
  );
}
