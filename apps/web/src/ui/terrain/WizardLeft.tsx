// Levý sloupec průvodce (maketa PR1, PR4 a „Poloha domu“ z PR3).
import type { Session } from '../../session/session.ts';
import { FromSwitch } from './SurveySource.tsx';
import { cz, Check, Meters, Note, Value } from './parts.tsx';
import { Button } from '../kit/Button.tsx';
import { Icon } from '../icons/Icon.tsx';
import { SIZES, type Job } from './wizard-data.ts';
import type { TerrainWizard } from './wizard.ts';

const JOBS: readonly (readonly [Job['key'], string])[] = [
  ['parcels', 'Hranice a čísla parcel'],
  ['photo', 'Ortofoto'],
  ['heights', 'Výšky terénu'],
];

function Search({ w }: { w: TerrainWizard }) {
  return (
    <>
      <div class="tw-search">
        <Icon name="search" size={15} />
        <input
          type="text"
          autoFocus
          placeholder="Adresa nebo parcela"
          aria-label="Adresa nebo parcela"
          data-testid="terrain-search"
          maxLength={100}
          defaultValue={w.text}
          onInput={(e) => w.setText(e.currentTarget.value)}
          onKeyDown={(e) => e.key === 'Enter' && void w.search()}
        />
      </div>
      {w.places.length > 0 && (
        <div class="tw-hits" role="listbox" aria-label="Nalezená místa">
          {w.places.map((p, i) => (
            <button
              type="button"
              role="option"
              key={`${i}${p.name}`}
              aria-selected={i === w.picked}
              disabled={w.busy}
              data-testid="terrain-hit"
              onClick={() => void w.pick(i)}
            >
              <span>{p.name}</span>
              <small>{p.kind}</small>
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function Jobs({ jobs }: { jobs: readonly Job[] }) {
  return (
    <>
      <h5>Stahování</h5>
      {JOBS.flatMap(([key, name]) => {
        const j = jobs.find((x) => x.key === key);
        if (!j) return [];
        const kind = j.state === 'ok' ? 'ok' : j.state === 'fail' ? 'bad' : undefined;
        return [
          <Note
            key={key}
            {...(kind ? { kind } : {})}
            icon={kind === 'ok' ? 'tpl-ok' : kind ? 'tpl-warn' : 'import'}
          >
            <b>{name}</b>
            <br />
            {j.text}
          </Note>,
        ];
      })}
    </>
  );
}

function ErrorBox({ w }: { w: TerrainWizard }) {
  if (!w.error) return null;
  return (
    <div class="tw-error" role="alert" data-testid="terrain-error">
      <b>{w.error.title}</b>
      <span>{w.error.detail}</span>
      {w.error.retry && (
        <Button kind="primary" testid="terrain-retry" onClick={() => void w.retry()}>
          Zkusit znovu
        </Button>
      )}
    </div>
  );
}

function Choices({ w }: { w: TerrainWizard }) {
  return (
    <>
      <p class="tw-hint">Adresa, nebo parcela: „Vinohrady 2281/1“.</p>
      <hr />
      <h5>Jak velké okolí</h5>
      <div class="tw-seg" role="radiogroup" aria-label="Jak velké okolí">
        {SIZES.map((m) => (
          <button
            type="button"
            role="radio"
            key={m}
            aria-checked={w.size === m}
            data-testid={`terrain-size-${m}`}
            onClick={() => w.setSize(m)}
          >
            {m} m
          </button>
        ))}
      </div>
      <p class="tw-hint">Rámeček jde na mapě táhnout. Střed je dům.</p>
      <hr />
      <h5>Co stáhnout</h5>
      <Check on disabled testid="terrain-want-heights" title="Bez výšek terén nevznikne" set={() => {}}>
        Výšky terénu
      </Check>
      <Check on={w.want.parcels} testid="terrain-want-parcels" set={(on) => w.setWant('parcels', on)}>
        Hranice a čísla parcel
      </Check>
      <Check on={w.want.photo} testid="terrain-want-photo" set={(on) => w.setWant('photo', on)}>
        Ortofoto (letecký snímek)
      </Check>
      <span class="tw-space" />
      <Note icon="lock">
        Nic se neodešle, dokud nestiskneš Enter nebo Stáhnout. Odejde jen hledaný text a výřez mapy.
      </Note>
    </>
  );
}

/** Krok 1: Odkud. */
export function SourceStep({ s, w }: { s: Session; w: TerrainWizard }) {
  const failed = !!w.error || w.busy;
  return (
    <div class="tw-left">
      {!s.model.site?.terrain && <FromSwitch s={s} survey={false} />}
      <Search w={w} />
      {failed ? (
        <>
          <hr />
          {w.jobs.length > 0 ? <Jobs jobs={w.jobs} /> : w.busy && <p class="tw-hint">Hledám…</p>}
          <span class="tw-space" />
          <ErrorBox w={w} />
        </>
      ) : (
        <>
          <Choices w={w} />
          {w.jobs.some((j) => j.state === 'fail') && (
            <Note kind="warn" icon="tpl-warn">
              Nestáhlo se:{' '}
              {w.jobs
                .filter((j) => j.state === 'fail')
                .map((j) => (j.key === 'photo' ? 'ortofoto' : 'parcely'))
                .join(', ')}
              . Pokračovat jde i bez toho.
            </Note>
          )}
        </>
      )}
    </div>
  );
}

/** Krok 2: Poloha domu. */
export function PlaceStep({ w }: { w: TerrainWizard }) {
  const { georef: g, houseRange: r } = w;
  return (
    <div class="tw-left">
      <h5>Poloha domu</h5>
      <Value label="Počátek projektu Y">{cz(g.sjtskY, 2)} m</Value>
      <Value label="Počátek projektu X">{cz(g.sjtskX, 2)} m</Value>
      <Value label="Natočení k severu">{cz(g.rotationDeg, 0)}°</Value>
      <label class="tw-row">
        <span>±0,000 =</span>
        <Meters
          value={w.zero}
          testid="terrain-zero"
          label="Nadmořská výška ±0,000"
          set={(m) => w.setZero(m)}
        />
      </label>
      {r && (
        <p class="tw-hint" data-testid="terrain-under">
          Terén u domu má {cz(r[0], 1)} až {cz(r[1], 1)}. Dům se nehne, terén se posadí pod něj.
        </p>
      )}
    </div>
  );
}
