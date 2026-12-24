// Okno Zkontrolovat změny podkladů (schválená maketa PK2): řádek na podklad, výsledek slovy a Nahradit.
import type { Session } from '../../session/session.ts';
import { siteUi } from '../../session/site-ui.ts';
import { Icon } from '../icons/Icon.tsx';
import { Button } from '../kit/Button.tsx';
import { Dialog } from '../kit/Dialog.tsx';
import { Note } from '../terrain/parts.tsx';
import type { BackdropCheck, CheckRow } from './check.ts';
import { closeCheck } from './open.ts';
import '../../styles/terrain.css';
import '../../styles/site.css';

const LOOK = {
  run: ['', 'import'],
  same: ['ok', 'tpl-ok'],
  done: ['ok', 'tpl-ok'],
  changed: ['warn', 'tpl-warn'],
  fail: ['bad', 'tpl-warn'],
} as const;

function Row({ c, r }: { c: BackdropCheck; r: CheckRow }) {
  const [cls, icon] = LOOK[r.state];
  return (
    <div
      class="sp-check"
      data-testid={`check-${['parcels', 'cadastre', 'names'].includes(r.key) ? r.key : 'photo'}`}
      data-state={r.state}
    >
      <span class={`tw-note ${cls}`}>
        <Icon name={icon} size={18} />
      </span>
      <span>
        <b>{r.name}</b>
        <small>{r.when}</small>
      </span>
      <span>{r.text}</span>
      {r.state === 'changed' && (
        <Button small testid="check-replace" onClick={() => c.replace(r.key)}>
          Nahradit
        </Button>
      )}
      {r.state === 'fail' && (
        <Button small testid="check-retry" onClick={() => void c.retry(r.key)}>
          Zkusit znovu
        </Button>
      )}
    </div>
  );
}

export function CheckDialog({ s }: { s: Session }) {
  const c = siteUi(s).check;
  if (!c) return null;
  return (
    <Dialog
      title="Zkontrolovat změny podkladů"
      testid="check-dialog"
      class="sp-check-dialog"
      onClose={() => closeCheck(s)}
      footEnd={
        <>
          <Button testid="check-close" onClick={() => closeCheck(s)}>
            Zavřít
          </Button>
          <Button
            kind="primary"
            testid="check-replace-all"
            disabled={!c.changes.length}
            onClick={() => c.replaceAll()}
          >
            Nahradit vše novější
          </Button>
        </>
      }
    >
      <div>
        {c.rows.map((r) => (
          <Row key={r.key} c={c} r={r} />
        ))}
      </div>
      <Note icon="info">
        Program sám nic nemění: nahradí data až na tvoje tlačítko. Posunutá čísla a tvoje označení pozemků
        zůstanou.
      </Note>
    </Dialog>
  );
}
