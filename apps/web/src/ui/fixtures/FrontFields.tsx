// Předstěna v panelu (docs/navrh-zarizovaci-predmety.md kap. 4 a 6, Z4): hloubka a výška před vložením i u vybrané
// předstěny. Vše jde příkazy wallFront.create a wallFront.update.
import { FRONT, FRONT_DEPTH, frontDepth, isWallFront, type Wall } from '@bim-light/core';
import { frontHeight } from '../../session/fixture-texts.ts';
import { fixtureUi, setFixtureUi } from '../../session/fixtures.ts';
import type { Session } from '../../session/session.ts';
import { Note, Tabs } from '../cabinet-menu/parts.tsx';
import { Num } from '../cabinet-panel/fields.tsx';
import { NewStatusField } from '../infobox/NewStatus.tsx';
import { Section } from '../infobox/Section.tsx';
import { NumberInput } from '../NumberInput.tsx';

type Size = { depth: number; height: number | null };

function Fields(p: { size: Size; of: string; on: (v: Partial<Size>) => void }) {
  const { depth, height } = p.size;
  return (
    <>
      <div class="cp-row3">
        <Num
          label="Hloubka"
          testid="front-depth"
          of={p.of}
          value={depth}
          on={(v) => p.on({ depth: Math.min(FRONT_DEPTH.max, Math.max(FRONT_DEPTH.min, v)) })}
        />
        {height !== null && (
          <Num
            label="Výška"
            testid="front-height"
            of={p.of}
            value={height}
            on={(v) => v > 0 && p.on({ height: v })}
          />
        )}
      </div>
      <div class="fx-choice">
        <span>Horní hrana</span>
        <Tabs
          testid="front-top"
          label="Horní hrana"
          value={height === null ? 'ceiling' : 'own'}
          items={[
            ['own', 'Vlastní výška'],
            ['ceiling', 'Ke stropu'],
          ]}
          on={(v) => p.on({ height: v === 'ceiling' ? null : (height ?? FRONT.height) })}
        />
      </div>
    </>
  );
}

/** Vkládaná předstěna. */
export function FrontPlace({ s }: { s: Session }) {
  const { front } = fixtureUi(s);
  return (
    <div class="cm-in" data-testid="cm-page">
      <div class="fx-box" data-testid="fixture-tool">
        <b>Předstěna</b>
        <span>Najeďte ke stěně a klikněte, vyplní volnou mezeru.</span>
      </div>
      <Fields
        size={front}
        of="new"
        on={(v) => {
          setFixtureUi(s, { front: { ...front, ...v } });
          s.changed();
        }}
      />
      <div class="cm-dnes">
        <NewStatusField s={s} />
      </div>
      <Note>Umyvadlo, WC a radiátor, které na stěně už visí, přejdou na předstěnu a jejich osa zůstane.</Note>
    </div>
  );
}

/** Vybraná předstěna: záda zůstanou na stěně, předměty jdou s lícem. */
export function FrontSection({ s, wall }: { s: Session; wall: Wall }) {
  if (!isWallFront(wall)) return null;
  const height = frontHeight(wall);
  const set = (v: Partial<Size>) => s.run('wallFront.update', { wallId: wall.id, ...v });
  return (
    <Section title="Předstěna" info="Záda zůstanou na stěně, předměty jdou s lícem.">
      <label>
        Hloubka (mm)
        <NumberInput
          testid="front-depth"
          value={frontDepth(s.model, wall)}
          onSet={(depth) => set({ depth })}
        />
      </label>
      {height !== null && (
        <label>
          Výška nad podlahou (mm)
          <NumberInput testid="front-height" value={height} onSet={(v) => set({ height: v })} />
        </label>
      )}
      <label class="check">
        <input
          type="checkbox"
          data-testid="front-ceiling"
          checked={height === null}
          onChange={(e) => set({ height: e.currentTarget.checked ? null : FRONT.height })}
        />
        Ke stropu
      </label>
    </Section>
  );
}
