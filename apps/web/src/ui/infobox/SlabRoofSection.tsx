// Info box stropu – napojení na šikmou střechu (pokyn uživatele 2026-12-01, vzor Archicad): napojeno na
// střechu (roviny, společné vrstvy) / Zrušit napojení; nenapojený strop: výběr střechy a Napojit. Model mění
// jen příkazy slab.joinRoof / slab.unjoinRoof (stejně jako nástroj Spojit prvky a AI).
import { allRoofs, slabRoofJoints, type Model, type Slab } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { Section } from './Section.tsx';

const INFO =
  'Strop se prodlouží nebo ořízne ke střeše; vrstvy společné stropu a střeše (odspodu, stejný materiál) ' +
  'přejdou plynule ze stropu do střechy a nad stropem ve střeše pokračují jen krytina a její podklad. ' +
  'Napojit jde i nástrojem Spojit prvky (E): klik na strop, pak na střechu.';

function roofName(m: Model, id: string): string {
  const r = m.elements[id];
  const t = r?.category === 'roof' ? m.roofTypes[r.typeId] : undefined;
  return t ? `${t.mark} ${t.name}` : id;
}

function Joined({ s, slab }: { s: Session; slab: Slab }) {
  const roofId = slab.roofJoin?.roofId ?? '';
  const joints = slabRoofJoints(s.model, slab);
  const n = joints.length;
  const text = s.model.elements[roofId]
    ? `${roofName(s.model, roofId)} – ${n} ${n === 1 ? 'rovina' : 'roviny'}`
    : 'smazaná';
  return (
    <>
      <div class="ib-row">
        <span class="muted">Střecha</span>
        <strong data-testid="slab-roof-join">{text}</strong>
      </div>
      <div class="ib-row">
        <span class="muted">Společné vrstvy</span>
        <strong data-testid="slab-roof-shared">{joints[0]?.shared ?? 0}</strong>
      </div>
      <button data-testid="slab-roof-unjoin" onClick={() => s.run('slab.unjoinRoof', { slabIds: [slab.id] })}>
        Zrušit napojení
      </button>
    </>
  );
}

function NotJoined({ s, slab }: { s: Session; slab: Slab }) {
  const roofs = allRoofs(s.model);
  const [pick, setPick] = useState('');
  const target = roofs.some((r) => r.id === pick) ? pick : (roofs[0]?.id ?? '');
  return (
    <>
      {roofs.length > 1 && (
        <label>
          Střecha
          <select
            data-testid="slab-roof-pick"
            value={target}
            onChange={(e) => setPick(e.currentTarget.value)}
          >
            {roofs.map((r) => (
              <option key={r.id} value={r.id}>
                {roofName(s.model, r.id)}
              </option>
            ))}
          </select>
        </label>
      )}
      <button
        data-testid="slab-roof-join-btn"
        onClick={() => s.run('slab.joinRoof', { slabId: slab.id, roofId: target })}
      >
        Napojit na střechu
      </button>
    </>
  );
}

export function SlabRoofSection({ s, slab }: { s: Session; slab: Slab }) {
  if (!slab.roofJoin && (slab.slabFunction !== 'ceiling' || !allRoofs(s.model).length)) return null;
  return (
    <Section title="Napojení na střechu" info={INFO}>
      {slab.roofJoin ? <Joined s={s} slab={slab} /> : <NotJoined s={s} slab={slab} />}
    </Section>
  );
}
