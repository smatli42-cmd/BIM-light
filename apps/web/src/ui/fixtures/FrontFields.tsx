// Předstěna v panelu (docs/navrh-zarizovaci-predmety.md kap. 4 a 6, Z4): hloubka a výška před vložením i u vybrané
// předstěny. Vše jde příkazy wallFront.create a wallFront.update.
import { FRONT, FRONT_DEPTH, frontDepth, isWallFront, type Wall } from '@bim-light/core';
import { flag } from '../../flags.ts';
import { frontHeight } from '../../session/fixture-texts.ts';
import { fixtureUi, setFixtureUi } from '../../session/fixtures.ts';
import type { Session } from '../../session/session.ts';
import { Note, Tabs } from '../cabinet-menu/parts.tsx';
import { Num } from '../cabinet-panel/fields.tsx';
import '../../styles/cabinet-panel.css';
import '../../styles/cabinet-fields.css';
import '../../styles/cabinet-menu-parts.css';
import '../../styles/fixtures.css';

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
      <Note>Umyvadlo, WC a radiátor, které na stěně už visí, přejdou na předstěnu a jejich osa zůstane.</Note>
    </div>
  );
}

/** Vybraná předstěna: záda zůstanou na stěně, předměty jdou s lícem. */
export function FrontSection({ s, wall }: { s: Session; wall: Wall }) {
  if (!flag('zarizovaci-predmety') || !isWallFront(wall)) return null;
  return (
    <div class="fx fx-front" data-testid="front-section">
      <b>Předstěna</b>
      <Fields
        size={{ depth: frontDepth(s.model, wall), height: frontHeight(wall) }}
        of={wall.id}
        on={(v) => s.run('wallFront.update', { wallId: wall.id, ...v })}
      />
    </div>
  );
}
