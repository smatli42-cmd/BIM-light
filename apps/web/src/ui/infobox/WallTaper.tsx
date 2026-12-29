// Lichoběžníková stěna v info boxu (STAV-steny-tvar, vzor Archicad Geometrie stěny): tloušťka na začátku
// a na konci u nové stěny (metoda Lichoběžníková) i u vybrané přímé stěny; „Rovná“ lichoběžník zruší.
import { wallThicknesses, type Wall } from '@bim-light/core';
import { newWallTaper, taperThicknesses } from '../../session/new-wall-taper.ts';
import type { Session } from '../../session/session.ts';
import { Section } from './Section.tsx';
import { Input } from '../kit/Input.tsx';
import { shownNumber, typedNumber } from '../kit/typed-number.ts';

const INFO =
  'Mění se proměnná vrstva skladby (výchozí nosná), ostatní vrstvy drží tloušťku. Referenční čára stojí, ' +
  'šikmý je líc na straně tloušťky. Jen přímá stěna.';

function Num(p: { label: string; value: number; testid: string; onSet: (v: number) => void }) {
  return (
    <label>
      {p.label}
      <Input
        data-testid={p.testid}
        value={shownNumber(p.value)}
        onChange={(e) => {
          const v = typedNumber(e.currentTarget.value, 'positive');
          if (v > 0) p.onSet(v);
        }}
      />
    </label>
  );
}

/** Nástroj Stěna, metoda Lichoběžníková: tloušťky nové stěny. */
export function NewTaperFields({ s }: { s: Session }) {
  if (s.wallMethod !== 'taper') return null;
  const t = taperThicknesses(s);
  const set = (k: 'start' | 'end') => (v: number) => {
    newWallTaper(s)[k] = v;
    s.changed();
  };
  return (
    <Section title="Lichoběžníková stěna" info={INFO}>
      <Num label="Tloušťka na začátku (mm)" value={t.start} testid="new-taper-start" onSet={set('start')} />
      <Num label="Tloušťka na konci (mm)" value={t.end} testid="new-taper-end" onSet={set('end')} />
    </Section>
  );
}

/** Jedna vybraná přímá stěna: tloušťky na koncích, Rovná. */
export function SelectedTaperFields({ s, walls }: { s: Session; walls: Wall[] }) {
  const w = walls[0];
  if (walls.length !== 1 || !w) return null;
  if (w.outline)
    return (
      <Section
        title="Geometrie stěny"
        info="Stěna z obrysu: jeden materiál, výška jako u stěny, bez napojení vrstvami."
      >
        <p class="muted" data-testid="wall-outline-info">
          Z obrysu – překryv se sousedními stěnami ořízne priorita materiálu.
        </p>
      </Section>
    );
  if (w.path.kind === 'arc' && Math.abs(w.path.bulge) > 1e-9) return null;
  const t = wallThicknesses(s.model, w);
  const set = (k: 'start' | 'end') => (v: number) =>
    s.run('wall.setTaper', {
      wallId: w.id,
      thicknessStart: k === 'start' ? v : t.start,
      thicknessEnd: k === 'end' ? v : t.end,
    });
  return (
    <Section title="Geometrie stěny" info={INFO}>
      <Num label="Tloušťka na začátku (mm)" value={t.start} testid="sel-taper-start" onSet={set('start')} />
      <Num label="Tloušťka na konci (mm)" value={t.end} testid="sel-taper-end" onSet={set('end')} />
      {w.taper && (
        <button data-testid="taper-remove" onClick={() => s.run('wall.removeTaper', { wallIds: [w.id] })}>
          Rovná (tloušťka podle typu)
        </button>
      )}
    </Section>
  );
}
