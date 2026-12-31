// Nástroj Kaslík na trám: co klik udělá a rozměr kaslíku podle osy (jen tam, kde trám v modelu není).
import { BOX_WIDTH } from '@bim-light/core';
import { beamBoxDefaults, type BeamBoxDefaults } from '../../session/beam-box-defaults.ts';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { Section } from '../infobox/Section.tsx';

export function NewBeamBoxInfo({ s }: { s: Session }) {
  const d = beamBoxDefaults(s);
  const set = (p: Partial<BeamBoxDefaults>) => (Object.assign(d, p), s.changed());
  return (
    <div data-testid="beambox-new">
      <Section
        title="Kaslík na trám"
        info="Rozměr, skladba i čela se poznají z trámu a z podhledu vedle něj."
      >
        <p class="muted">
          Klik na trám ho obloží. Víc trámů vedle sebe, třeba dřevěný s ocelovými profily: Shift+klik na každý
          a Enter.
        </p>
      </Section>
      <Section title="Kde trám není" info="Kaslík se nakreslí osou: klik na začátek, klik na konec.">
        <label>
          Šířka (mm)
          <NumberInput
            testid="beambox-new-width"
            value={d.width}
            rule={BOX_WIDTH}
            onSet={(width) => set({ width })}
          />
        </label>
        <label>
          Hloubka pod podhledem (mm)
          <NumberInput
            testid="beambox-new-depth"
            value={d.depth}
            rule={{ min: 20, max: 1500 }}
            onSet={(depth) => set({ depth })}
          />
        </label>
      </Section>
    </div>
  );
}
