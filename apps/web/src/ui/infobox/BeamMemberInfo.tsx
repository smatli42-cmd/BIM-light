// Info box vybraného pásku a kleštiny (připomínka uživatele 2026-11-29: „po kliknutí na hotový pásek už nejde
// změnit úhel ani vzdálenost“): parametry uloženého umístění – pásek úhel, výška spodní hrany na líci sloupku
// od podlahy (pokyn uživatele 2026-11-30) a strana, s náhledem a kótou; vzdálenost spoje a délka jako výsledek,
// upozornění, když pásek vaznici nezasáhne. Párová kleština výška osy. Změna = příkaz beam.setBrace /
// beam.setCollar (stejně jako AI); osa se přepočítá od sloupku a vaznice / mezi krokvemi.
import { plainText } from '../../session/plain-text.ts';
import { BRACE_DEFAULTS, braceResult, inferBracePlace, type Beam } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { BraceSketch } from '../beam-schema/BraceSketch.tsx';
import { NumberInput } from '../NumberInput.tsx';
import { Select } from './beam-fields.tsx';
import { Section } from './Section.tsx';

const FOOT_LABEL = 'Výška napojení na sloupek od podlahy (mm)';
const FOOT_INFO =
  'Výška spodní hrany pásku v místě, kde protne líc sloupku, nad podlahou podlaží sloupku (kóta v náhledu). ' +
  'Spolu s úhlem určuje pásek: horní konec se dopočítá ke spodnímu líci vaznice, délka je výsledek.';

const same = <T,>(xs: readonly T[]): T | '' => (xs.every((x) => x === xs[0]) ? (xs[0] ?? '') : '');
const fmt = (v: number) => String(Math.round(v));

/** Výsledek zadání: vzdálenost spoje a délka (u více pásků jen stejné), nebo upozornění. */
function BraceResult({ s, beams, refused }: { s: Session; beams: Beam[]; refused: string | null }) {
  const rs = beams.map((b) => braceResult(s.model, b));
  const err = rs.find((r) => r && 'error' in r);
  const msg = refused ? `Nezměněno: ${refused}` : err && 'error' in err ? err.error : null;
  if (msg)
    return (
      <p class="brace-warn" data-testid="brace-warning" role="alert">
        {msg}
      </p>
    );
  const ok = rs.flatMap((r) => (r && 'arm' in r ? [r] : []));
  const [arm, len] = [same(ok.map((r) => r.arm)), same(ok.map((r) => r.length))];
  return (
    <p class="brace-result" data-testid="brace-result">
      Spoj s vaznicí od osy sloupku: {arm === '' ? '—' : `${fmt(arm)} mm`}, délka osy pásku:{' '}
      {len === '' ? '—' : `${fmt(len)} mm`}
    </p>
  );
}

function BraceSection({ s, beams }: { s: Session; beams: Beam[] }) {
  // Odmítnutá změna (pásek by vaznici nezasáhl) – upozornění zůstane v info boxu, dokud se nezadá jiná hodnota.
  const [refused, setRefused] = useState<{ key: string; msg: string } | null>(null);
  const places = beams.map((b) => inferBracePlace(s.model, b));
  if (!places.length || places.some((p) => !p)) return null;
  const ps = places as NonNullable<(typeof places)[number]>[];
  const ids = beams.map((b) => b.id);
  const key = ids.join(',');
  const set = (p: Record<string, unknown>) => {
    const r = s.run('beam.setBrace', { beamIds: ids, ...p });
    setRefused(r.ok ? null : { key, msg: plainText(r.error.message) });
  };
  const [angle, foot, side] = [
    same(ps.map((p) => p.angle)),
    same(ps.map((p) => p.footHeight)),
    same(ps.map((p) => p.side)),
  ];
  const [a, f] = [
    angle === '' ? BRACE_DEFAULTS.angle : angle,
    foot === '' ? BRACE_DEFAULTS.footHeight : foot,
  ];
  return (
    <Section title="Pásek" info={FOOT_INFO} testid="brace-info">
      <label title={FOOT_INFO}>
        {FOOT_LABEL}
        <NumberInput testid="brace-foot" value={f} onSet={(v) => set({ footHeight: v })} />
      </label>
      <label>
        Úhel pásku od vodorovné (°)
        <NumberInput testid="brace-angle" value={a} onSet={(v) => set({ angle: v })} />
      </label>
      <Select
        label="Strana po vaznici"
        testid="brace-side"
        value={side === '' ? '' : String(side)}
        options={[
          ['1', 've směru vaznice (od začátku ke konci)'],
          ['-1', 'proti směru vaznice'],
        ]}
        on={(v) => v && set({ side: Number(v) })}
      />
      <BraceSketch angle={a} footHeight={f} testid="brace-sketch" />
      <BraceResult s={s} beams={beams} refused={refused?.key === key ? refused.msg : null} />
    </Section>
  );
}

function CollarSection({ s, beams }: { s: Session; beams: Beam[] }) {
  const zs = beams.map((b) => (b.place?.kind === 'collar' ? b.place.z : null));
  if (!zs.length || zs.some((z) => z === null)) return null;
  const z = same(zs);
  return (
    <Section title="Párová kleština" info="Obě fošny páru se přepočítají mezi krokvemi." testid="collar-info">
      <label>
        Výška osy kleštin nad podlažím (mm)
        <NumberInput
          testid="collar-z"
          value={z === '' || z === null ? 0 : z}
          onSet={(v) => s.run('beam.setCollar', { beamIds: beams.map((b) => b.id), z: v })}
        />
      </label>
    </Section>
  );
}

/** Parametry pásků / kleštin, když jsou vybrané jen ony. */
export function BeamMemberSection({ s, beams }: { s: Session; beams: Beam[] }) {
  if (beams.every((b) => b.role === 'brace')) return <BraceSection s={s} beams={beams} />;
  if (beams.every((b) => b.role === 'collar')) return <CollarSection s={s} beams={beams} />;
  return null;
}
