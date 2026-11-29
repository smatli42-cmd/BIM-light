// Info box vybraného pásku a kleštiny (připomínka uživatele 2026-11-29: „po kliknutí na hotový pásek už nejde
// změnit úhel ani vzdálenost“): parametry uloženého umístění – pásek úhel, vzdálenost spoje s vaznicí od osy
// sloupku a strana (s náhledem a kótou), párová kleština výška osy. Změna = příkaz beam.setBrace /
// beam.setCollar (stejně jako AI); osa se přepočítá od sloupku a vaznice / mezi krokvemi.
import { inferBracePlace, type Beam } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { BraceSketch } from '../beam-schema/BraceSketch.tsx';
import { NumberInput } from '../NumberInput.tsx';
import { Select } from './beam-fields.tsx';
import { Section } from './Section.tsx';

export const ARM_LABEL = 'Vzdálenost spoje s vaznicí od osy sloupku (mm)';
export const ARM_INFO =
  'Vodorovně od osy sloupku k místu, kde pásek dosedne na spodní líc vaznice (kóta v náhledu). Čím větší, ' +
  'tím delší pásek a dál od sloupku podepírá vaznici.';

const same = <T,>(xs: readonly T[]): T | '' => (xs.every((x) => x === xs[0]) ? (xs[0] ?? '') : '');

function BraceSection({ s, beams }: { s: Session; beams: Beam[] }) {
  const places = beams.map((b) => inferBracePlace(s.model, b));
  if (!places.length || places.some((p) => !p)) return null;
  const ps = places as NonNullable<(typeof places)[number]>[];
  const ids = beams.map((b) => b.id);
  const set = (p: Record<string, unknown>) => s.run('beam.setBrace', { beamIds: ids, ...p });
  const [angle, arm, side] = [
    same(ps.map((p) => p.angle)),
    same(ps.map((p) => p.arm)),
    same(ps.map((p) => p.side)),
  ];
  return (
    <Section title="Pásek" info={ARM_INFO} testid="brace-info">
      <label>
        Úhel pásku od vodorovné (°)
        <NumberInput
          testid="brace-angle"
          value={angle === '' ? 45 : angle}
          onSet={(v) => set({ angle: v })}
        />
      </label>
      <label>
        {ARM_LABEL}
        <NumberInput testid="brace-arm" value={arm === '' ? 800 : arm} onSet={(v) => set({ arm: v })} />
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
      <BraceSketch angle={angle === '' ? 45 : angle} arm={arm === '' ? 800 : arm} testid="brace-sketch" />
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
