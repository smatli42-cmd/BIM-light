// Sekce spojených prvků (maketa panelu trámů, varianta A): Pásek, Kleštiny, Plná vazba, Kopie v rozteči,
// Výběr a zobrazení. Stejné příkazy a podmínky jako dnešní info box (BeamMemberInfo, TrussMove, BeamArray).
import { plainText } from '../../session/plain-text.ts';
import { braceResult, inferBracePlace, type Beam } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { mm } from '../field-picture/drawing.ts';
import { NumField } from '../field-picture/NumField.tsx';
import { Btn, Pick, Row, Seg, Stack } from '../field-picture/parts.tsx';
import type { ArrayDir } from '../infobox/beam-array.ts';
import { copyInArray } from '../infobox/beam-array.ts';
import { common, type TrussView } from './beam-view.ts';

type BracePlace = NonNullable<ReturnType<typeof inferBracePlace>>;

/** Uložená místa pásků; null = vybrané nejsou jen pásky mezi sloupkem a vaznicí. */
export function bracePlaces(s: Session, beams: readonly Beam[]): BracePlace[] | null {
  if (!beams.every((b) => b.role === 'brace')) return null;
  const ps = beams.map((b) => inferBracePlace(s.model, b));
  return ps.every((p): p is BracePlace => !!p) ? ps : null;
}

/** Výsledek zadání: vzdálenost spoje a délka, nebo upozornění (na stejném místě). */
function BraceResult({ s, beams, refused }: { s: Session; beams: Beam[]; refused: string | null }) {
  const rs = beams.map((b) => braceResult(s.model, b));
  const err = rs.find((r) => r && 'error' in r);
  const msg = refused ? `Nezměněno: ${refused}` : err && 'error' in err ? err.error : null;
  if (msg)
    return (
      <p class="fp-note bad" data-testid="brace-warning" role="alert">
        {msg}
      </p>
    );
  const ok = rs.flatMap((r) => (r && 'arm' in r ? [r] : []));
  const [arm, length] = [common(ok.map((r) => r.arm)), common(ok.map((r) => r.length))];
  return (
    <p class="fp-note" data-testid="brace-result">
      Spoj s vaznicí <b>{arm === null ? '—' : `${mm(arm)} mm`}</b> od osy sloupku · délka osy pásku{' '}
      <b>{length === null ? '—' : `${mm(length)} mm`}</b>
    </p>
  );
}

export function BraceSection({ s, beams, places }: { s: Session; beams: Beam[]; places: BracePlace[] }) {
  // Odmítnutá změna (pásek by vaznici nezasáhl): upozornění zůstane, dokud se nezadá jiná hodnota.
  const [refused, setRefused] = useState<{ key: string; msg: string } | null>(null);
  const ids = beams.map((b) => b.id);
  const key = ids.join();
  const set = (p: Record<string, unknown>) => {
    const r = s.run('beam.setBrace', { beamIds: ids, ...p });
    setRefused(r.ok ? null : { key, msg: plainText(r.error.message) });
  };
  const side = common(places.map((p) => p.side));
  return (
    <>
      <Row label="Výška napojení" k="foot" v="brace">
        <NumField
          testid="brace-foot"
          value={common(places.map((p) => p.footHeight))}
          onSet={(footHeight) => set({ footHeight })}
        />
      </Row>
      <Row label="Úhel pásku" k="angle" v="brace">
        <NumField
          testid="brace-angle"
          unit="°"
          value={common(places.map((p) => p.angle))}
          onSet={(angle) => set({ angle })}
        />
      </Row>
      <Stack label="Strana po vaznici" k="bside" v="brace">
        <Seg
          label="Strana po vaznici"
          testid="brace-side"
          value={side === null ? '' : String(side)}
          options={[
            ['1', 've směru'],
            ['-1', 'proti směru'],
          ]}
          onPick={(v) => v !== String(side) && set({ side: Number(v) })}
        />
      </Stack>
      <BraceResult s={s} beams={beams} refused={refused?.key === key ? refused.msg : null} />
    </>
  );
}

/** Výšky osy vybraných kleštin; null = nejsou to jen párové kleštiny s uloženým místem. */
export function collarHeights(beams: readonly Beam[]): number[] | null {
  const zs = beams.map((b) => (b.role === 'collar' && b.place?.kind === 'collar' ? b.place.z : null));
  return zs.every((z): z is number => z !== null) ? zs : null;
}

export function CollarSection({ s, beams, heights }: { s: Session; beams: Beam[]; heights: number[] }) {
  return (
    <>
      <Row label="Výška osy" k="cz" v="collar">
        <NumField
          testid="collar-z"
          value={common(heights)}
          onSet={(z) => s.run('beam.setCollar', { beamIds: beams.map((b) => b.id), z })}
        />
      </Row>
      <p class="fp-note">Výška je nad podlažím. Obě fošny páru se přepočítají mezi krokvemi.</p>
    </>
  );
}

export function TrussSection({ s, t }: { s: Session; t: TrussView }) {
  const move = (p: Record<string, number>) =>
    s.run('roofFrame.moveTruss', { roofId: t.roofId, truss: t.truss, ...p });
  return (
    <>
      <Row label="Poloha na hřebeni" k="along" v="truss">
        <NumField testid="truss-along" value={t.along} onSet={(to) => move({ to })} />
      </Row>
      <Row label="Posun svisle o" k="dz">
        <NumField testid="truss-dz" value={0} onSet={(dz) => dz && move({ dz })} />
      </Row>
      <p class="fp-note">Posune všech {t.beams} trámů vazby najednou.</p>
    </>
  );
}

export interface ArrayChoice {
  readonly dir: ArrayDir;
  readonly spacing: number;
  readonly count: number;
}
export const DIR_TEXT: readonly [ArrayDir, string][] = [
  ['normal', 'kolmo na trám'],
  ['x', 'po ose X (doprava)'],
  ['-x', 'po ose X (doleva)'],
  ['y', 'po ose Y (nahoru)'],
  ['-y', 'po ose Y (dolů)'],
];
export const dirText = (d: ArrayDir): string => DIR_TEXT.find(([k]) => k === d)?.[1] ?? '';

export function ArraySection(p: { s: Session; value: ArrayChoice; onChange: (v: ArrayChoice) => void }) {
  const { s, value: a, onChange } = p;
  const count = (n: number) => Math.max(1, Math.min(500, Math.round(n)));
  return (
    <>
      <Row label="Směr" k="dir" v="array">
        <Pick
          testid="beam-array-dir"
          value={a.dir}
          options={DIR_TEXT}
          onPick={(v) => onChange({ ...a, dir: v as ArrayDir })}
        />
      </Row>
      <Row label="Rozteč" k="spacing" v="array">
        <NumField
          testid="beam-array-spacing"
          value={a.spacing}
          onSet={(spacing) => onChange({ ...a, spacing })}
        />
      </Row>
      <Row label="Počet kopií" k="count" v="array">
        <NumField
          testid="beam-array-count"
          unit="×"
          value={a.count}
          onSet={(n) => onChange({ ...a, count: count(n) })}
        />
      </Row>
      <Btn testid="beam-array-run" kind="wide main" onClick={() => copyInArray(s, a)}>
        Kopírovat {a.count}× po {mm(a.spacing)} mm
      </Btn>
    </>
  );
}
