// Okno Vložit terén ze zaměření (maketa PR2, DX1–DX4, PR3): Odkud · Co jsem přečetl · Poloha a napojení.
import type { Session } from '../../session/session.ts';
import { Button } from '../kit/Button.tsx';
import { Dialog } from '../kit/Dialog.tsx';
import { closeWizard } from './open.ts';
import { insertSurvey } from './survey-insert.ts';
import type { SurveyWork } from './survey-work.ts';
import { DrawingStep } from './SurveyDrawing.tsx';
import { PlaceSurvey, sectionReady } from './SurveyPlace.tsx';
import { FileStep } from './SurveySource.tsx';
import { TableStep } from './SurveyTable.tsx';
import { Steps } from './TerrainDialog.tsx';
import '../../styles/terrain-survey.css';

const LEGENDS = {
  points: [['ok', 'jistě'], ['moved', 'posunutý text'], ['unsure', 'nejasné'], ['bad', 'chybí nebo nesedí']],
  cuzk: [['ok', 'do 0,3 m'], ['up', 'bod je výš než ČÚZK'], ['down', 'bod je níž']],
} as const; // prettier-ignore

function Foot({ w }: { w: SurveyWork }) {
  const text = (t: string) => <span class="tw-hint">{t}</span>;
  if (w.step === 1) return text('Projekt se změní až posledním krokem.');
  if (w.step === 3)
    return text('Řez hranicí je v místě, kde se zaměření od ČÚZK liší nejvíc. Výšky jsou zvětšené.');
  if (w.doc?.format === 'txt') return text('Sloupec změníš v jeho hlavičce.');
  if (w.tab === 'issues') return text('Nic nedoplňuji potichu. Každé rozhodnutí je u bodu uložené.');
  if (w.tab === 'edges') return text('Hrany přidá další verze programu, soubor pak jen načteš znovu.');
  return (
    <div class="tw-legend">
      {LEGENDS[w.tab].map(([k, t]) => (
        <span key={k}>
          <i class={k} />
          {t}
        </span>
      ))}
    </div>
  );
}

function Buttons({ s, w }: { s: Session; w: SurveyWork }) {
  const go = (step: 1 | 2 | 3) => {
    w.step = step;
    w.changed();
  };
  if (w.step === 1)
    return (
      <>
        <Button testid="terrain-cancel" onClick={() => closeWizard(s)}>
          Zrušit
        </Button>
        {w.result && (
          <Button kind="primary" testid="survey-next" onClick={() => go(2)}>
            Pokračovat
          </Button>
        )}
      </>
    );
  return (
    <>
      <Button testid="terrain-back" onClick={() => go(w.step === 3 ? 2 : 1)}>
        Zpět
      </Button>
      {w.step === 2 ? (
        <Button kind="primary" testid="survey-next" disabled={!!w.result?.ask} onClick={() => go(3)}>
          Pokračovat
        </Button>
      ) : (
        <Button
          kind="primary"
          testid="terrain-insert"
          disabled={!!w.drawing || w.busy || !sectionReady(w)}
          onClick={() => insertSurvey(s, w)}
        >
          {w.old ? 'Vyměnit zaměření' : 'Vložit terén'}
        </Button>
      )}
    </>
  );
}

export function SurveyDialog({ s, w }: { s: Session; w: SurveyWork }) {
  return (
    <Dialog
      title={w.old ? 'Načíst zaměření znovu' : 'Vložit terén'}
      testid="terrain-dialog"
      class="terrain-dialog"
      size="lg"
      modal
      note={<Steps names={['Odkud', 'Co jsem přečetl', 'Poloha a napojení']} step={w.step} />}
      onClose={() => closeWizard(s)}
      footStart={<Foot w={w} />}
      footEnd={<Buttons s={s} w={w} />}
    >
      {w.step === 1 && <FileStep s={s} w={w} />}
      {w.step === 2 && (w.doc?.format === 'txt' ? <TableStep s={s} w={w} /> : <DrawingStep s={s} w={w} />)}
      {w.step === 3 && <PlaceSurvey w={w} />}
    </Dialog>
  );
}
