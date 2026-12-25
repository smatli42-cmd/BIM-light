// Okno Vložit terén (schválená maketa PR1, PR3, PR4): vlevo zadání, uprostřed mapa, vpravo náhled a čísla.
import { gridRange, slopeAt } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { selectTerrain, terrainUi } from '../../session/terrain-ui.ts';
import { open3D } from '../../view3d/state.ts';
import { Button } from '../kit/Button.tsx';
import { Dialog } from '../kit/Dialog.tsx';
import { closeWizard } from './open.ts';
import { cz, Note, Value } from './parts.tsx';
import { SurveyDialog } from './SurveyDialog.tsx';
import { PlaceStep, SourceStep } from './WizardLeft.tsx';
import { WizardMap } from './WizardMap.tsx';
import { WizardPreview } from './WizardPreview.tsx';
import type { TerrainWizard } from './wizard.ts';
import '../../styles/terrain.css';

export function Steps({ step, names }: { step: number; names: readonly string[] }) {
  return (
    <span class="tw-steps">
      {names.map((t, i) => (
        <span key={t} class={i + 1 === step ? 'on' : i + 1 < step ? 'done' : ''}>
          <i>{i + 1}</i>
          {t}
        </span>
      ))}
    </span>
  );
}

const size = (bytes: number) =>
  bytes < 1000 ? `${bytes} B` : bytes < 1e6 ? `${Math.round(bytes / 1000)} kB` : `${cz(bytes / 1e6, 1)} MB`;

function Facts({ w }: { w: TerrainWizard }) {
  const { grid, center } = w;
  const range = grid && gridRange(grid);
  const terrain = grid && { id: '', status: 'existing' as const, sources: [grid] };
  const slope = terrain && center ? slopeAt(terrain, center) : null;
  return (
    <div class="tw-facts">
      <Value label="Nejnižší a nejvyšší" testid="terrain-range">
        {range ? `${cz(range.min, 1)} – ${cz(range.max, 1)} m` : '–'}
      </Value>
      <Value label="Spád u domu" testid="terrain-slope">
        {slope ? `${cz(slope.percent, 0)} % ${slope.toward}` : '–'}
      </Value>
      <Value label="Výškových bodů" testid="terrain-count">
        {grid ? cz(grid.cols * grid.rows, 0) : '–'}
      </Value>
      <Value label="Přibude do projektu" testid="terrain-bytes">
        {grid ? size(w.bytes) : '–'}
      </Value>
    </div>
  );
}

function Right({ w }: { w: TerrainWizard }) {
  return (
    <div class="tw-right">
      <h5>Náhled</h5>
      <WizardPreview grid={w.grid} photo={(w.want.photo && (w.ready?.photo ?? w.area?.photo)) || null} />
      <Facts w={w} />
      <hr />
      <Note kind="warn" icon="tpl-warn">
        <b>Orientační výšky.</b> Přesnost 0,18 m na volné ploše, 0,30 m v porostu. Pro povolení a stavbu
        objednej zaměření.
      </Note>
      <Note icon="info">
        Zdroj ČÚZK, {w.year}, licence CC BY 4.0. Uvedení zdroje je u snímku ve 3D a v info boxu terénu.
      </Note>
    </div>
  );
}

function insert(s: Session, w: TerrainWizard) {
  const params = w.params();
  if (!params) return;
  const mark = s.editor.mark();
  const { georef, ...around } = params;
  // Terén už v projektu je (jen ze zaměření): okolí se k němu přidá.
  const added = !!s.model.site?.terrain;
  const same = JSON.stringify(georef) === JSON.stringify(s.model.project.georef);
  const ok = added
    ? (same || s.run('project.setGeoreference', { ...georef }).ok) && s.run('terrain.addSource', around).ok
    : s.run('terrain.create', params).ok;
  if (!ok) return s.editor.rollback(mark);
  if (added && !same) s.editor.squash(mark, 'Přidat okolí z ČÚZK');
  closeWizard(s);
  selectTerrain(s);
  // Po vložení se ukáže 3D, tam je terén vidět celý.
  open3D(s, true);
}

function Buttons({ s, w }: { s: Session; w: TerrainWizard }) {
  if (w.step === 2)
    return (
      <>
        <Button testid="terrain-back" onClick={() => w.back()}>
          Zpět
        </Button>
        <Button kind="primary" testid="terrain-insert" onClick={() => insert(s, w)}>
          Vložit terén
        </Button>
      </>
    );
  return (
    <>
      <Button testid="terrain-cancel" onClick={() => closeWizard(s)}>
        Zrušit
      </Button>
      {!w.error?.retry && (
        <Button
          kind="primary"
          testid="terrain-download"
          disabled={!w.center || w.busy}
          onClick={() => void w.download()}
        >
          Stáhnout a pokračovat
        </Button>
      )}
    </>
  );
}

export function TerrainDialog({ s }: { s: Session }) {
  const { wizard: w, survey } = terrainUi(s);
  if (survey) return <SurveyDialog s={s} w={survey} />;
  if (!w) return null;
  // Výpadek (maketa PR4): jen mapa a Zkusit znovu, bez náhledu a Stáhnout.
  const down = !!w.error?.retry;
  const foot = down ? (
    <span class="tw-hint">Co se už stáhlo, zůstane připravené, dokud okno nezavřeš.</span>
  ) : (
    <Note kind="ok" icon="tpl-ok">
      Data zůstanou v projektu, dál funguje i bez internetu.
    </Note>
  );
  return (
    <Dialog
      title="Vložit terén"
      testid="terrain-dialog"
      class="terrain-dialog"
      size="lg"
      modal
      note={<Steps names={['Odkud', 'Poloha']} step={w.step} />}
      onClose={() => closeWizard(s)}
      footStart={foot}
      footEnd={<Buttons s={s} w={w} />}
    >
      {w.step === 1 ? <SourceStep s={s} w={w} /> : <PlaceStep w={w} />}
      <WizardMap w={w} still={w.step === 2} />
      {!down && <Right w={w} />}
    </Dialog>
  );
}
