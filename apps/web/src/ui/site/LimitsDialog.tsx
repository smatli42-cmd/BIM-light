// Okno Ochrany a omezení v místě (schválená maketa OM1): vlevo místo na mapě, vpravo ano / ne / nezjištěno se zdrojem a
// spolehlivostí. Otevření nic neposílá, na služby jde až Zjistit.
import { LIMIT_DEFS, orderedFolders, PLAN_URL, reliabilityOf, sheetLabel, sheetsInFolder, sourceName, type LimitState, type Sheet } from '@bim-light/core'; // prettier-ignore
import type { Session } from '../../session/session.ts';
import { siteUi } from '../../session/site-ui.ts';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';
import { btnClass, Button } from '../kit/Button.tsx';
import { Dialog } from '../kit/Dialog.tsx';
import { Dropdown } from '../kit/Dropdown.tsx';
import { MenuItem, MenuSep } from '../kit/Menu.tsx';
import { Note } from '../terrain/parts.tsx';
import type { LimitsFinder, ShownLimit } from './limits.ts';
import { LimitsMap } from './LimitsMap.tsx';
import { closeLimits, placeLimits, sheetsWithLimits } from './open-limits.ts';
import '../../styles/terrain.css';
import '../../styles/site.css';
import '../../styles/site-limits.css';

const LOOK: Readonly<Record<LimitState, readonly [cls: string, icon: IconName, label: string]>> = {
  yes: ['warn', 'tpl-warn', 'ano'],
  no: ['ok', 'tpl-ok', 'ne'],
  info: ['', 'info', 'informace'],
  unknown: ['', 'help', 'nezjištěno'],
};

function Value({ l }: { l: ShownLimit }) {
  if (l.run) return <span class="sp-limit-run">Ptám se služby…</span>;
  if (l.kind !== 'plan' || l.state !== 'unknown') return <span>{l.text}</span>;
  return (
    <span>
      nezjištěno,{' '}
      <a href={PLAN_URL} target="_blank" rel="noreferrer" data-testid="limit-plan-link">
        otevřít národní geoportál
      </a>
    </span>
  );
}

function Row({ l }: { l: ShownLimit }) {
  const [cls, icon, label] = l.run ? (['', 'import', 'zjišťuji'] as const) : LOOK[l.state];
  const def = LIMIT_DEFS[l.kind];
  const trust = l.row ? reliabilityOf(l.row) : '';
  return (
    <div class="sp-limit" data-testid={`limit-${l.kind}`} data-state={l.run ? 'run' : l.state}>
      <span class={`tw-note ${cls}`} role="img" aria-label={label} title={label}>
        <Icon name={icon} size={18} />
      </span>
      <b>{def.label}</b>
      <Value l={l} />
      <small>
        {[l.row ? sourceName(l.row) : def.source.name, trust].filter(Boolean).join(' · ')}
        {l.older && <i>údaj z {l.older}</i>}
      </small>
    </div>
  );
}

/** Vložit do výkresu: nový výkres, nebo některý z projektu; kde už seznam je, ten se jen otevře. */
function PlaceMenu({ s, disabled }: { s: Session; disabled: boolean }) {
  const sheets: Sheet[] = [null, ...orderedFolders(s.model).map((f) => f.id)].flatMap((id) => sheetsInFolder(s.model, id)); // prettier-ignore
  const has = new Set(sheetsWithLimits(s.model).map((x) => x.id));
  return (
    <Dropdown button="Vložit do výkresu" class={btnClass()} testid="limits-place" disabled={disabled} right>
      {(close) => {
        const go = (id: string | null) => {
          close();
          placeLimits(s, id);
        };
        return (
          <>
            <MenuItem label="Nový výkres" icon="sheet" testid="limits-place-new" onClick={() => go(null)} />
            {sheets.length > 0 && <MenuSep />}
            {sheets.map((x) => (
              <MenuItem
                key={x.id}
                label={sheetLabel(s.model, x)}
                shortcut={has.has(x.id) ? 'už tam je' : undefined}
                testid="limits-place-sheet"
                onClick={() => go(x.id)}
              />
            ))}
          </>
        );
      }}
    </Dropdown>
  );
}

function Actions({ s, f }: { s: Session; f: LimitsFinder }) {
  return (
    <>
      <Button
        kind={f.known ? 'normal' : 'primary'}
        testid="limits-find"
        disabled={f.busy || !f.place}
        onClick={() => void f.find()}
      >
        {f.busy ? 'Zjišťuji…' : f.known ? 'Zjistit znovu' : 'Zjistit'}
      </Button>
      <PlaceMenu s={s} disabled={f.busy || !f.known} />
      <Button kind={f.known ? 'primary' : 'normal'} testid="limits-done" onClick={() => closeLimits(s)}>
        {f.known ? 'Hotovo' : 'Zavřít'}
      </Button>
    </>
  );
}

export function LimitsDialog({ s }: { s: Session }) {
  const f = siteUi(s).limits;
  if (!f) return null;
  return (
    <Dialog
      title="Ochrany a omezení v místě"
      note={f.when}
      testid="limits-dialog"
      size="lg"
      class="terrain-dialog sp-limits"
      onClose={() => closeLimits(s)}
      footStart={<span class="tw-hint">Výsledek zůstane v projektu s datem a zdrojem.</span>}
      footEnd={<Actions s={s} f={f} />}
    >
      <LimitsMap m={s.model} place={f.place} />
      <div class="sp-limits-side">
        {f.problem && (
          <div data-testid="limits-problem">
            <Note kind="warn" icon="tpl-warn">
              {f.problem}
            </Note>
          </div>
        )}
        <div>
          {f.lines.map((l) => (
            <Row key={l.kind} l={l} />
          ))}
        </div>
        <span class="tw-space" />
        <Note icon="info">
          Orientační přehled pro začátek projektu, nenahrazuje vyjádření úřadů. Závazné je vyjádření
          příslušného úřadu. Když služba neodpoví, napíše se „nezjištěno“, nikdy „ne“.
        </Note>
      </div>
    </Dialog>
  );
}
