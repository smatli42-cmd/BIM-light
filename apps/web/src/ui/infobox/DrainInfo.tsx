// Info box vybrané vpusti (Dočasné kóty dalších prvků 1): typ, světlost a mazání – stejné příkazy jako seznam vpustí
// v sekci Spád; odtud jde vybrat i deska, které vpusť patří.
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { Section } from './Section.tsx';
import { DrainTypeSelect } from './SlabDrainageChecks.tsx';

export function SelectedDrainsInfo({ s }: { s: Session }) {
  const drains = s.selection.of('drainIds').flatMap((id) => s.model.drains[id] ?? []);
  const first = drains[0];
  if (!first) return null;
  const drainIds = drains.map((d) => d.id);
  const one = drains.length === 1;
  return (
    <Section title={one ? 'Vpusť' : 'Vpusti'}>
      {one && (
        <label>
          Typ <DrainTypeSelect s={s} drainId={first.id} typeId={first.typeId ?? null} />
        </label>
      )}
      {drains.every((d) => !d.typeId) && (
        <label>
          DN (mm){' '}
          <NumberInput
            value={first.diameter}
            testid="drain-dn"
            onSet={(diameter) => diameter > 0 && s.run('drain.update', { drainIds, diameter })}
          />
        </label>
      )}
      <button onClick={() => (s.selection.only('slabIds', [first.hostId]), s.changed())}>Vybrat desku</button>
      <button onClick={() => s.run('selection.delete', { drainIds })}>
        Smazat <kbd>Del</kbd>
      </button>
    </Section>
  );
}
