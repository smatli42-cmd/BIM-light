// Společné části průvodce zaměřením (maketa PR2, PR4): přepínač zdroje, vybraný soubor, zpráva pro geodeta a okolí
// z ČÚZK. Před stiskem Stáhnout okolí nic neodejde.
import type { ComponentChildren } from 'preact';
import { sampleEdgeFiles, sampleSurveyFiles } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { terrainUi } from '../../session/terrain-ui.ts';
import { pickSurveyFile } from '../../platform/survey-file.ts';
import { Icon } from '../icons/Icon.tsx';
import { Button } from '../kit/Button.tsx';
import { Check, Note } from './parts.tsx';
import { switchSource } from './open.ts';
import type { SurveyWork } from './survey-work.ts';

export function FromSwitch({ s, survey }: { s: Session; survey: boolean }) {
  return (
    <div class="tw-seg" role="radiogroup" aria-label="Odkud terén bude">
      {([[false, 'Z ČÚZK', 'cuzk'], [true, 'Ze zaměření', 'survey']] as const).map(([on, label, id]) => (
        <button
          type="button"
          role="radio"
          key={id}
          aria-checked={on === survey}
          data-testid={`terrain-from-${id}`}
          onClick={() => on !== survey && switchSource(s, on)}
        >
          {label}
        </button>
      ))}
    </div>
  );
} // prettier-ignore

/** Vybere soubor a přečte ho; soubor zůstane v počítači. */
export async function chooseFile(s: Session, w: SurveyWork) {
  try {
    const f = await pickSurveyFile();
    if (f && terrainUi(s).survey === w) w.load(f);
  } catch (e) {
    w.error = { title: 'Soubor nejde přečíst', detail: e instanceof Error ? e.message : String(e) };
    w.changed();
  }
}

export function FileBox(p: { name: string; detail: string; children?: ComponentChildren }) {
  return (
    <div class="tw-box">
      <div class="tw-file">
        <Icon name="new-file" size={24} />
        <span>
          <b data-testid="survey-file">{p.name}</b>
          <small>{p.detail}</small>
        </span>
      </div>
      {p.children}
    </div>
  );
}

export const FILE_HINT = 'Umí TXT, CSV a DXF. Místo DWG požádej geodeta o DXF.';
const MESSAGE =
  'TXT: číslo, Y, X, výška, kód. S-JTSK, Bpv. DXF stačí 2D, výška a kód napsané u bodu, body, výšky a hrany v různých hladinách. Prosím ne DWG.';

export function ForSurveyor({ s }: { s: Session }) {
  const copy = () =>
    void navigator.clipboard.writeText(MESSAGE).then(
      () => s.toast('Zpráva pro geodeta je ve schránce.', 'ok'),
      () => s.toast('Schránka není dostupná, text si označ a zkopíruj.', 'bad'),
    );
  return (
    <>
      <h5>Zpráva pro geodeta</h5>
      <p class="tw-hint">{MESSAGE}</p>
      <div>
        <Button testid="survey-copy" onClick={copy}>
          <Icon name="copy" size={15} />
          Zkopírovat
        </Button>
      </div>
    </>
  );
}

export function ErrorBox({ w }: { w: SurveyWork }) {
  if (!w.error) return null;
  return (
    <div class="tw-error" role="alert" data-testid="survey-error">
      <b>{w.error.title}</b>
      <span>{w.error.detail}</span>
      {w.error.net && (
        <Button kind="primary" testid="survey-retry" onClick={() => void w.download()}>
          Zkusit znovu
        </Button>
      )}
    </div>
  );
}

const JOBS = { parcels: 'Parcely', photo: 'Ortofoto', heights: 'Výšky' } as const;

/** Okolí z ČÚZK, dokud pod zaměřením není. */
export function AroundBox({ w }: { w: SurveyWork }) {
  if (w.hasAround || !w.points.length || w.result?.ask === 'place') return null;
  if (w.busy)
    return (
      <div class="tw-box" data-testid="survey-loading">
        <b>Stahuji okolí</b>
        <small>{w.jobs.map((j) => `${JOBS[j.key]}: ${j.text}`).join(' · ')}</small>
      </div>
    );
  return (
    <>
      <ErrorBox w={w} />
      <div class="tw-box" data-testid="survey-around">
        <b>Okolí z ČÚZK ještě nemám</b>
        <small>Bez něj není mapa, porovnání výšek ani terén za zaměřením. Vložit jde i tak, třeba bez internetu.</small>
        <div class="tw-seg" role="radiogroup" aria-label="Jak velké okolí">
          {w.sizes.map((m) => (
            <button type="button" role="radio" key={m} aria-checked={w.around === m} onClick={() => w.setSize(m)}>
              {m} m
            </button>
          ))}
        </div>
        <Check on={w.want.parcels} testid="survey-want-parcels" set={(on) => w.setWant('parcels', on)}>
          Hranice a čísla parcel
        </Check>
        <Check on={w.want.photo} testid="survey-want-photo" set={(on) => w.setWant('photo', on)}>
          Ortofoto (letecký snímek)
        </Check>
        <div>
          <Button testid="survey-download" onClick={() => void w.download()}>
            Stáhnout okolí
          </Button>
        </div>
        <Note icon="lock">Odejde jen výřez mapy, soubor od geodeta nikdy.</Note>
      </div>
    </>
  );
} // prettier-ignore

/** Zkušební soubory jen v ukázce, ke které patří. */
const samples = (s: Session) => {
  const key = new URLSearchParams(location.search).get('ukazka');
  if (key === 'teren-hrany') return sampleEdgeFiles(s.model.project.georef);
  return key?.startsWith('teren-zamereni') ? sampleSurveyFiles() : [];
};

/** Krok 1: výběr souboru. */
export function FileStep({ s, w }: { s: Session; w: SurveyWork }) {
  return (
    <>
      <div class="tw-left">
        {!w.old && <FromSwitch s={s} survey />}
        <div>
          <Button kind="primary" testid="survey-choose" onClick={() => void chooseFile(s, w)}>
            Vybrat soubor…
          </Button>
        </div>
        <p class="tw-hint">{FILE_HINT}</p>
        {samples(s).map((f) => (
          <button
            type="button"
            class="btn-link"
            key={f.name}
            data-testid="survey-sample"
            onClick={() => w.load({ ...f, size: f.text.length })}
          >
            Zkušební soubor {f.name}
          </button>
        ))}
        <hr />
        <ForSurveyor s={s} />
        <span class="tw-space" />
        <ErrorBox w={w} />
        <Note icon="lock">Soubor zůstane v tvém počítači, nikam se neposílá.</Note>
      </div>
      <div class="tw-map">
        <p class="tw-map-empty">Vyber soubor od geodeta. Tady ukážu, co jsem z něj přečetl.</p>
      </div>
    </>
  );
}
