// Sekce Odkazová čára (maketa P6, P7): Automaticky / Nikdy, tvar čáry a zakončení u prvku.
import type { LabelType } from '@bim-light/core';
import { Field, Seg } from './parts.tsx';
import { END_NAMES } from './texts.ts';

export function LeaderSection({ type, upd }: { type: LabelType; upd: (p: Record<string, unknown>) => void }) {
  const { show, path, end } = type.leader;
  return (
    <>
      <div class="le-inline">
        <Seg
          testid="label-leader"
          value={show}
          options={[
            ['auto', 'Automaticky'],
            ['off', 'Nikdy'],
          ]}
          on={(leader) => upd({ leader })}
        />
        <span class="le-hint">
          {show === 'off'
            ? 'Popisky tohoto typu čáru nemají.'
            : 'Kreslí se, jen když je celá popiska mimo prvek.'}
        </span>
      </div>
      {show === 'auto' && (
        <>
          <Field label="Tvar čáry">
            <Seg
              testid="label-leader-path"
              value={path}
              options={[
                ['straight', 'Rovná'],
                ['elbow', 'Lomená'],
              ]}
              on={(leaderPath) => upd({ leaderPath })}
            />
          </Field>
          <Field label="Zakončení">
            <Seg
              testid="label-leader-end"
              value={end}
              options={[
                ['dot', END_NAMES.dot],
                ['arrow', END_NAMES.arrow],
                ['none', END_NAMES.none],
              ]}
              on={(leaderEnd) => upd({ leaderEnd })}
            />
          </Field>
        </>
      )}
    </>
  );
}
