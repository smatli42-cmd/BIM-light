// Uložení dole a nahoře (docs/maketa-editor-typu-ostatni.md 2.6): každý nosný díl má tvar konce, hloubku pod
// podlahou (podle skladby podlahy, nebo vlastní) a délku.
import { hasAssembly, isBearing, typeParts, type StairPart } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { mm } from '../../field-picture/drawing.ts';
import { Btn, Pick, Row, Sub } from '../../field-picture/parts.tsx';
import { END_TILES } from '../../stair-picture/index.ts';
import { Note } from '../layer-types/controls.tsx';
import { Tiles } from '../shell/inputs.tsx';
import { Num } from '../shell/num.tsx';
import { floorsOf } from './floors.ts';
import type { P } from './PartList.tsx';
import { END_NAMES, endOf } from './stair-fields.ts';

const SHAPES = (['horizontal', 'vertical', 'notch'] as const).map(
  (k) => [k, END_NAMES[k], END_TILES[k]] as const,
);

function End({ c, t, part, side }: P & { part: StairPart; side: 'foot' | 'head' }) {
  const end = endOf(part, side);
  if (!end) return null;
  const id = `stair-end-${part.id}-${side}`;
  const set = (patch: object) =>
    void c.s.run('stairType.setPart', { typeId: t.id, part: part.id, [side]: patch });
  const floor = floorsOf(c.m, t)[side];
  return (
    <>
      <Sub>{side === 'foot' ? 'Dole' : 'Nahoře'}</Sub>
      <Tiles
        label="Tvar"
        testid={`${id}-shape`}
        k={side}
        v="re"
        cols={3}
        items={SHAPES}
        value={end.shape}
        onPick={(shape) => set({ shape })}
      />
      <Row label="Pod podlahou" k={side} v="re" box>
        <Pick
          testid={`${id}-auto`}
          value={end.auto ? 'auto' : 'own'}
          options={[
            ['auto', `podle skladby (${mm(floor)})`],
            ['own', 'vlastní hloubka'],
          ]}
          onPick={(v) => set({ auto: v === 'auto' })}
        />
      </Row>
      <Num c={c} id={`${id}-depth`} />
      <Num c={c} id={`${id}-length`} />
    </>
  );
}

export function Ends({ c, t }: P) {
  const [picked, setPicked] = useState<string | null>(null);
  if (!hasAssembly(t))
    return (
      <>
        <Note testid="stair-ends-none">
          Jednoduchý typ stojí na hotové podlaze. Vlastní uložení má každý nosný díl typu rozloženého na díly.
        </Note>
        <Btn testid="stair-ends-split" onClick={() => void c.s.run('stairType.splitParts', { typeId: t.id })}>
          Rozložit na díly
        </Btn>
      </>
    );
  const parts = typeParts(t).filter(isBearing);
  const part = parts.find((p) => p.id === picked) ?? parts[0];
  if (!part) return <Note>Stupně jsou vetknuté do zdi – nosný díl s uložením typ nemá.</Note>;
  return (
    <>
      {parts.length > 1 && (
        <Row label="Nosný díl" box>
          <Pick
            testid="stair-end-part"
            value={part.id}
            options={parts.map((p) => [p.id, p.name] as const)}
            onPick={setPicked}
          />
        </Row>
      )}
      <End c={c} t={t} part={part} side="foot" />
      <End c={c} t={t} part={part} side="head" />
      <Note>
        Každý nosný díl má své uložení. Výška pod podlahou se bere z desky, na které schodiště stojí.
      </Note>
    </>
  );
}
