// Šikmina skříně v info boxu (připomínka uživatele 2026-12-11): zaklopení, odsazení od střechy a ruční
// šikmina se zámkem (základ 16). Bez zámku se šikmina bere ze střechy; zámek ji drží a střecha ji
// nepřepisuje, odemknutí ji vrátí ke střeše. Vše přes příkaz cabinet.setSlope (jeden krok Zpět).
import { slopeFromRoof, slopeOf, type Cabinet, type ManualSlope } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';
import { Num, Seg } from '../stair/StairFields.tsx';

const LOWS = [
  ['back', 'Vzadu'],
  ['front', 'Vpředu'],
  ['left', 'Vlevo'],
  ['right', 'Vpravo'],
] as const;

export function CabinetSlope({ s, c }: { s: Session; c: Cabinet }) {
  return (
    <Section
      title="Šikmina"
      info="Šikmina se bere ze střechy. Zámek ji nastaví ručně a střecha ji pak nemění; odemknutí ji vrátí ke střeše."
    >
      <SlopeFields s={s} c={c} />
    </Section>
  );
}

/** Pole šikminy bez nadpisu sekce (panel skříně R7). */
export function SlopeFields({ s, c }: { s: Session; c: Cabinet }) {
  const sl = slopeOf(c);
  const roof = sl.manual ? null : slopeFromRoof(s.model, c);
  const set = (p: Record<string, unknown>) => s.run('cabinet.setSlope', { cabinetId: c.id, ...p });
  const m = sl.manual ?? roof;
  return (
    <>
      <label class="check">
        <input
          type="checkbox"
          data-testid="cabinet-slope-cover"
          checked={sl.cover}
          onChange={(e) => set({ cover: e.currentTarget.checked })}
        />
        Zaklopit šikminu
      </label>
      <label class="check">
        <input
          type="checkbox"
          data-testid="cabinet-slope-lock"
          checked={!!sl.manual}
          onChange={(e) => set({ lock: e.currentTarget.checked })}
        />
        Zamknout (ruční šikmina)
      </label>
      {!sl.manual && (
        <Num
          label="Odsazení od střechy"
          testid="cabinet-slope-offset"
          value={sl.offset}
          on={(v) => set({ offset: v })}
        />
      )}
      {m && <ManualFields m={m} set={set} />}
    </>
  );
}

/** Nízká strana, sklon a výška šikminy (úprava kteréhokoli šikminu zamkne). */
function ManualFields({ m, set }: { m: ManualSlope; set: (p: Record<string, unknown>) => void }) {
  return (
    <>
      <Seg testid="cabinet-slope-low" value={m.low} items={LOWS} on={(v) => set({ low: v })} />
      <Num label="Sklon (°)" testid="cabinet-slope-angle" value={m.angle} on={(v) => set({ angle: v })} />
      <Num
        label="Výška na nízké straně"
        testid="cabinet-slope-height"
        value={m.height}
        on={(v) => set({ height: v })}
      />
    </>
  );
}
