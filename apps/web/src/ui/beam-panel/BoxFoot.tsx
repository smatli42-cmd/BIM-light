// Kaslík vybraných trámů: založit jedním klikem, nebo vybrat ten, který na nich už je (navrh-rovny-podhled.md).
import type { Beam } from '@bim-light/core';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import { Btn } from '../field-picture/parts.tsx';

export function BoxFoot({ s, beams }: { s: Session; beams: readonly Beam[] }) {
  if (!flag('kaslik')) return null;
  const ids = beams.map((b) => b.id);
  const own = Object.values(s.model.beamBoxes).filter(
    ({ host }) => host.kind === 'beams' && host.beamIds.some((id) => ids.includes(id)),
  );
  const pick = (list: readonly string[]) => (s.selection.only('beamBoxIds', [...list]), s.changed());
  const create = () => {
    const r = s.run('beamBox.create', { beamIds: ids });
    if (r.ok) pick(r.created);
  };
  return (
    <div class="fp-foot">
      {own.length ? (
        <Btn testid="beam-box-pick" onClick={() => pick(own.map((b) => b.id))}>
          Vybrat kaslík
        </Btn>
      ) : (
        <Btn testid="beam-box-create" onClick={create}>
          Obložit kaslíkem
        </Btn>
      )}
    </div>
  );
}
