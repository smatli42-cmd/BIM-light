// Info box místnosti › Povrchy: plocha přes zóny vybraná klikem ve výkresu obkladu (krok C připomínek
// 2026-12-07; Revit Split Face + Paint) – typ úpravy, svislé hrany od začátku líce, výšky, smazání. Stejné
// příkazy covering.updateRegion / removeRegion jako tažení ve výkresu a AI.
import { edgeU, regionsFor, roomSurfaces, type CoveringRegion, type Room } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { TypeSelect, WALL_KINDS } from './CoveringZones.tsx';

const BIND = { start: 'od začátku', end: 'od konce' } as const;

/** Svislé hrany (od začátku líce, navázání) a výšky plochy; horní 0 = ke stropu. */
function RegionEdges(p: { g: CoveringRegion; u0: number; u1: number; set: (patch: object) => void }) {
  const { g, u0, u1, set } = p;
  return (
    <>
      <div
        class="ib-zone"
        title="Svislé hrany v mm od začátku líce; plocha drží vzdálenost od svého konce líce"
      >
        <span>u</span>
        <NumberInput testid="covering-region-u0" value={u0} onSet={(v) => set({ u0: v })} />
        <NumberInput testid="covering-region-u1" value={u1} onSet={(v) => set({ u1: v })} />
        <span class="muted">
          {BIND[g.u0.from]} / {BIND[g.u1.from]}
        </span>
      </div>
      <div class="ib-zone" title="Výška spodní a horní hrany nad čistou podlahou (horní 0 = ke stropu)">
        <span>v</span>
        <NumberInput testid="covering-region-v0" value={g.v0} onSet={(v) => set({ v0: v })} />
        <NumberInput
          testid="covering-region-v1"
          value={g.v1 ?? 0}
          onSet={(v) => set({ v1: v > 0 ? v : null })}
        />
      </div>
    </>
  );
}

export function RegionPick({ s, r }: { s: Session; r: Room }) {
  const f = s.selection.face;
  if (!f?.region || f.roomId !== r.id) return null;
  const g = regionsFor(r, f.wallId, f.side).find((x) => x.id === f.region);
  if (!g) return null;
  const length =
    roomSurfaces(s.model, r).find(
      (x) => x.wallId === f.wallId && x.side === f.side && (x.run ?? 0) === (g.run ?? 0),
    )?.faceLength ?? 0;
  const base = { roomId: r.id, wallId: f.wallId, side: f.side, regionId: g.id };
  const set = (patch: object) => s.run('covering.updateRegion', { ...base, ...patch });
  const remove = () => {
    if (s.run('covering.removeRegion', base).ok)
      s.selection.face = { roomId: r.id, wallId: f.wallId, side: f.side };
    s.changed();
  };
  const u0 = Math.round(edgeU(g.u0, length));
  const u1 = Math.round(edgeU(g.u1, length));
  return (
    <div class="ib-face" data-testid="covering-region-pick">
      <div class="ib-row">
        <strong>Plocha {g.id}</strong>
        <span class="muted">
          {u1 - u0} × {g.v1 === null ? 'do stropu' : `${g.v1 - g.v0} mm`} · vlastní spárořez
        </span>
      </div>
      <TypeSelect
        s={s}
        value={g.typeId}
        kinds={WALL_KINDS}
        testid="covering-region-type"
        onSet={(typeId) => set({ typeId })}
      />
      <RegionEdges g={g} u0={u0} u1={u1} set={set} />
      <div class="ib-row">
        <button
          data-testid="covering-region-delete"
          title="Smaže plochu (Delete ve výkresu); platí zase zóny"
          onClick={remove}
        >
          Smazat plochu
        </button>
      </div>
    </div>
  );
}
