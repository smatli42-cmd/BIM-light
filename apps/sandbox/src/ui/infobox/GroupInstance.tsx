// Info box skupiny – instance (skupiny-rozbor 8, 12, 14, 16): vyloučené prvky a Obnovit, Vybrat všechny
// instance, typ skupiny (záměna), počátek (poloha a natočení – patří typu), podlaží a odsazení, kopie na
// jiná podlaží. Vše jen příkazy group.* (stejně jako AI).
import { instancesOf, leafMembers, type Id } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { selectIds } from '../../session/groups.ts';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';

function Placement({ s, groupId }: { s: Session; groupId: Id }) {
  const g = s.model.groups[groupId];
  if (!g) return null;
  const p = g.placement;
  const r = (v: number) => Math.round(v);
  const origin = (point: { x: number; y: number }) => s.run('group.setOrigin', { groupId, point });
  return (
    <>
      <label>
        Počátek X (mm)
        <NumberInput testid="group-origin-x" value={r(p.x)} onSet={(x) => origin({ x, y: p.y })} />
      </label>
      <label>
        Počátek Y (mm)
        <NumberInput testid="group-origin-y" value={r(p.y)} onSet={(y) => origin({ x: p.x, y })} />
      </label>
      <label>
        Natočení počátku (°)
        <NumberInput
          testid="group-origin-angle"
          value={Math.round(p.rotationDeg * 100) / 100}
          onSet={(a) => s.run('group.setOrigin', { groupId, angleDeg: a - p.rotationDeg })}
        />
      </label>
      <label>
        Odsazení od podlaží (mm)
        <NumberInput
          testid="group-offset"
          value={r(p.z)}
          onSet={(z) => s.run('group.setOffset', { groupId, z })}
        />
      </label>
    </>
  );
}

function CopyToStorey({ s, groupId }: { s: Session; groupId: Id }) {
  const g = s.model.groups[groupId];
  const others = Object.values(s.model.storeys).filter((x) => x.id !== g?.storeyId);
  const [target, setTarget] = useState(others[0]?.id ?? '');
  if (!g || !others.length) return null;
  return (
    <div class="row">
      <select
        data-testid="group-storey-target"
        value={target}
        onChange={(e) => setTarget(e.currentTarget.value)}
      >
        {others.map((x) => (
          <option key={x.id} value={x.id}>
            {x.name}
          </option>
        ))}
      </select>
      <button
        data-testid="group-copy-storey"
        onClick={() => s.run('group.copyToStoreys', { groupId, storeyIds: [target] })}
      >
        Kopie na podlaží
      </button>
    </div>
  );
}

export function GroupInstance({ s, groupId }: { s: Session; groupId: Id }) {
  const g = s.model.groups[groupId];
  if (!g) return null;
  const excluded = g.excluded?.length ?? 0;
  const all = () =>
    selectIds(
      s,
      instancesOf(s.model, g.typeId).flatMap((x) => leafMembers(s.model, x.id)),
    );
  return (
    <>
      <label>
        Typ skupiny
        <select
          data-testid="group-type"
          value={g.typeId}
          onChange={(e) => s.run('group.setType', { groupId, typeId: e.currentTarget.value })}
        >
          {Object.values(s.model.groupTypes).map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <p class="muted" data-testid="group-storey">
        Podlaží: {s.model.storeys[g.storeyId]?.name ?? '–'}
        {excluded ? ` · vyloučeno ${excluded}` : ''}
      </p>
      <div class="row">
        <button data-testid="group-select-all" onClick={all}>
          Vybrat všechny instance
        </button>
        {excluded > 0 && (
          <button data-testid="group-restore" onClick={() => s.run('group.restore', { groupId })}>
            Obnovit vyloučené
          </button>
        )}
      </div>
      <Placement s={s} groupId={groupId} />
      <CopyToStorey s={s} groupId={groupId} />
    </>
  );
}
