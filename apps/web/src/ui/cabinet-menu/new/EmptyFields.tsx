// Volby nového kusu pod mírami: co má prázdný korpus uvnitř a vkládání víc kusů za sebou (pokyn uživatele 2026-12-27).
import {
  isChangedForm,
  newFurniture,
  resetForm,
  setNewFurniture,
  type EmptyForm,
} from '../../../session/new-furniture.ts';
import type { Session } from '../../../session/session.ts';
import { Check, Num } from '../../cabinet-panel/fields.tsx';
import { Act, releaseKeys, Section, Stepper, Tabs } from '../parts.tsx';

const DOORS = [
  ['0', 'Bez'],
  ['1', 'Jedny'],
  ['2', 'Dvoje'],
] as const;

/** Desky, sokl, záda, police a dvířka prázdného korpusu. */
export function EmptyFields({ s }: { s: Session }) {
  const { empty } = newFurniture(s);
  const set = (p: Partial<EmptyForm>) => setNewFurniture(s, { empty: { ...empty, ...p } });
  return (
    <Section title="Korpus">
      <div class="cp-row3">
        <Num
          label="Tloušťka desek"
          testid="cm-new-thickness"
          value={empty.thickness}
          on={(thickness) => set({ thickness })}
        />
        {empty.plinthOn && (
          <Num
            label="Výška soklu"
            testid="cm-new-plinth"
            value={empty.plinth}
            on={(plinth) => set({ plinth })}
          />
        )}
      </div>
      <Check
        label="Sokl"
        testid="cm-new-plinth-on"
        on={empty.plinthOn}
        set={(plinthOn) => set({ plinthOn })}
      />
      {empty.plinthOn && (
        <Check
          label="Sokl v líci dvířek"
          testid="cm-new-plinth-flush"
          on={empty.plinthFlush}
          set={(plinthFlush) => set({ plinthFlush })}
        />
      )}
      <Check label="Záda" testid="cm-new-back" on={empty.back} set={(back) => set({ back })} />
      <Stepper
        label="Police"
        testid="cm-new-shelves"
        value={empty.shelves}
        min={0}
        max={12}
        on={(shelves) => set({ shelves })}
      />
      <div class="cm-f">
        <span>Dvířka</span>
        <Tabs
          testid="cm-new-doors"
          label="Dvířka"
          value={`${empty.doors}`}
          items={DOORS}
          on={(v) => set({ doors: Number(v) as EmptyForm['doors'] })}
        />
      </div>
    </Section>
  );
}

/** Vkládat dál = víc stejných kusů za sebou levým klikem; druh si pamatuje poslední míry, tady se vrátí výchozí. */
export const Repeat = ({ s }: { s: Session }) => (
  <>
    <div onClick={releaseKeys}>
      <Check
        label="Vkládat dál (editor se neotevře)"
        testid="cm-new-again"
        on={newFurniture(s).again}
        set={(again) => setNewFurniture(s, { again })}
      />
    </div>
    {isChangedForm(s) && (
      <Act testid="cm-new-reset" run={() => resetForm(s)}>
        Výchozí míry
      </Act>
    )}
  </>
);
