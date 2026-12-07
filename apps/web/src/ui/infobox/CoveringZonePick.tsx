// Info box místnosti › Povrchy: zóna vybraná klikem ve výkresu obkladu (návrh pohled-steny-edit) – typ,
// horní hrana, rozdělit / sloučit; mění zóny místnosti, nebo jen stěny podle rozsahu z lišty okna výkresu
// (`zoneTarget` v jádře, stejný výsledek jako klik a tažení). Pod tím počet stěn s vlastními zónami.
import { hasOverride, zonesFor, zoneTarget, type Room } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { TypeSelect, WALL_KINDS } from './CoveringZones.tsx';

/** Po sloučení zón se pořadí posune: výběr zóny zrušit (líc zůstane vybraný). */
function dropZone(s: Session) {
  const f = s.selection.face;
  if (f) s.selection.face = { roomId: f.roomId, wallId: f.wallId, side: f.side };
  s.changed();
}

const round10 = (v: number) => Math.round(v / 10) * 10;

export function ZonePick({ s, r }: { s: Session; r: Room }) {
  const f = s.selection.face;
  if (!f || f.zone === undefined || f.roomId !== r.id) return null;
  const zones = zonesFor(r, f.wallId, f.side);
  const i = f.zone;
  const z = zones[i] ?? { typeId: null, top: null };
  const v0 = i > 0 ? (zones[i - 1]?.top ?? 0) : 0;
  const own = hasOverride(r, f.wallId, f.side);
  const where = zoneTarget(r, f.wallId, f.side, s.elevationEdit.scope);
  const base = { roomId: r.id, ...where };
  const scope = own
    ? 'vlastní zóny této stěny'
    : where.wallId
      ? 'založí vlastní zóny stěny'
      : 'celá místnost';
  const mid = round10(z.top === null ? v0 + 1000 : (v0 + z.top) / 2);
  return (
    <div class="ib-face" data-testid="covering-zone-pick">
      <div class="ib-row">
        <strong>Zóna {i + 1}</strong>
        <span class="muted">
          {v0}–{z.top ?? 'strop'} mm · {scope}
        </span>
      </div>
      <div class="ib-zone">
        <TypeSelect
          s={s}
          value={z.typeId}
          kinds={WALL_KINDS}
          testid="covering-zone-pick-type"
          onSet={(typeId) => s.run('covering.setZone', { ...base, index: i, typeId })}
        />
        {z.top !== null && (
          <span class="ib-zone-top">
            do{' '}
            <NumberInput
              testid="covering-zone-pick-top"
              value={z.top}
              onSet={(top) => s.run('covering.setZone', { ...base, index: i, top })}
            />
          </span>
        )}
      </div>
      <ZoneButtons s={s} base={base} index={i} mid={mid} canMerge={zones.length > 1 && i < zones.length} />
    </div>
  );
}

/** Rozdělit zónu v polovině (hranici pak dotáhnout ve výkresu) a sloučit s horní. */
function ZoneButtons(p: { s: Session; base: object; index: number; mid: number; canMerge: boolean }) {
  return (
    <div class="ib-row">
      <button
        data-testid="covering-zone-split"
        title={`Rozdělí zónu ve výšce ${p.mid} mm; hranici pak dotáhněte ve výkresu`}
        onClick={() => p.s.run('covering.splitZone', { ...p.base, at: p.mid })}
      >
        Rozdělit
      </button>
      <button
        data-testid="covering-zone-merge"
        title="Odebere zónu, zóna nad ní převezme její rozsah"
        disabled={!p.canMerge}
        onClick={() => p.s.run('covering.removeZone', { ...p.base, index: p.index }).ok && dropZone(p.s)}
      >
        Sloučit s horní
      </button>
    </div>
  );
}

/** Kolik stěn má vlastní zóny; Sjednotit je vrátí k zónám místnosti. */
export function OverridesNote({ s, r }: { s: Session; r: Room }) {
  const n = Object.keys(r.coverings?.wallOverrides ?? {}).length;
  if (!n) return null;
  return (
    <div class="ib-row" data-testid="covering-overrides">
      <span class="muted">{n === 1 ? '1 stěna má' : `${n} stěny mají`} vlastní zóny</span>
      <button
        data-testid="covering-clear-overrides"
        onClick={() => s.run('covering.clearOverrides', { roomId: r.id }).ok && dropZone(s)}
      >
        Sjednotit
      </button>
    </div>
  );
}
