// Nástroj Základy – patka (Z2, maketa N1 a N4): typ nové patky, kam se klikne a natočení samostatné patky.
import { newPadType, padDefaults, type PadDefaults } from '../../session/footing-state.ts';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';
import { NewStatusField } from '../infobox/NewStatus.tsx';
import { Section } from '../infobox/Section.tsx';
import { MmField, TypeField } from './fields.tsx';

export function NewPadInfo({ s }: { s: Session }) {
  const d = padDefaults(s);
  const set = (p: Partial<PadDefaults>) => (Object.assign(d, p), s.changed());
  return (
    <div data-testid="footing-pad-new">
      <TypeField
        s={s}
        shape="pad"
        value={newPadType(s)?.ref ?? ''}
        testid="footing-pad-new-type"
        onPick={(typeRef) => set({ typeRef })}
      />
      <NewStatusField s={s} />
      <Section title="Jak se zakládá" info="Patka jde se sloupkem i s jeho natočením.">
        <div class="ib-buttons">
          <IconButton
            icon="footing-pad"
            label="Pod sloupkem: klik na sloupek"
            pressed
            onClick={() => s.changed()}
          />
        </div>
        <p class="muted">Klik na sloupek založí patku. Klik na volné místo založí samostatnou patku.</p>
      </Section>
      <Section title="Poloha" info="Patka pod sloupkem se natočí podle něj, samostatná podle tohoto pole.">
        <MmField
          label="Natočení (°)"
          testid="footing-pad-new-angle"
          value={d.angle}
          rule={{ min: -360, max: 360 }}
          onSet={(v) => set({ angle: v ?? 0 })}
        />
        <p class="muted">Horní líc drží deska nebo pata sloupku, základová spára vyjde z výšky typu.</p>
      </Section>
    </div>
  );
}
