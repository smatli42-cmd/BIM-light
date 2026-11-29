// Sekce Napojení v info boxu stěny (hlášení uživatele 2026-11-29, Ardit „Napojení“ u konce stěny): volba
// pro začátek a konec – Automaticky, Pokos, Na tupo, Průběžně, Bez napojení. Jen příkaz wall.setJoinStyle;
// které volby jdou, říká jádro (endJoinInfo – stejně jako dotaz wall.joinStyles pro AI).
import { END_JOIN_LABELS, endJoinInfo, type EndJoinStyle, type PathEnd, type Wall } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Section } from './Section.tsx';

const END_LABEL: Record<PathEnd, string> = { start: 'Začátek', end: 'Konec' };

function EndField({ s, wall, end }: { s: Session; wall: Wall; end: PathEnd }) {
  const info = endJoinInfo(s.model, wall.id, end);
  if (!info.allowed.length)
    return (
      <p class="muted" data-testid={`join-${end}-free`}>
        {END_LABEL[end]}: volný konec
      </p>
    );
  return (
    <label>
      {END_LABEL[end]}
      <select
        data-testid={`join-${end}`}
        value={info.style}
        onChange={(e) =>
          s.run('wall.setJoinStyle', { wallId: wall.id, end, style: e.currentTarget.value as EndJoinStyle })
        }
      >
        {info.allowed.map((st) => (
          <option key={st} value={st}>
            {END_JOIN_LABELS[st]}
          </option>
        ))}
      </select>
    </label>
  );
}

const INFO =
  'Styl určuje setkání nosných vrstev v rohu; zateplení a omítka se řídí prioritami spojování. ' +
  'Na tupo = druhá stěna průběžná, Průběžně = tato stěna průběžná. Klik na značku napojení v rohu přepne průběžnou.';

/** Napojení konců jedné vybrané stěny. */
export function WallJoinsSection({ s, walls }: { s: Session; walls: Wall[] }) {
  const only = walls.length === 1 ? walls[0] : undefined;
  if (!only) return null;
  return (
    <Section title="Napojení" info={INFO} testid="wall-joins">
      <EndField s={s} wall={only} end="start" />
      <EndField s={s} wall={only} end="end" />
    </Section>
  );
}
