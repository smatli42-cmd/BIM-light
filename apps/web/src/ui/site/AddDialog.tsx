// Okno Přidat podklady (schválená maketa PK1): vlevo výkres a co stáhnout, uprostřed výřez, vpravo co přibude.
import { NETWORK_WARNING, SITE_PART_NAMES, SITE_SHEETS, type SitePart } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { siteUi } from '../../session/site-ui.ts';
import { Icon } from '../icons/Icon.tsx';
import { Button } from '../kit/Button.tsx';
import { Dialog } from '../kit/Dialog.tsx';
import { Check, cz, Note, Value } from '../terrain/parts.tsx';
import type { Job } from './add-order.ts';
import type { BackdropAdder } from './add.ts';
import { AddMap } from './AddMap.tsx';
import { closeAdd } from './open.ts';
import '../../styles/terrain.css';
import '../../styles/site.css';

/** Hledání místa; jen u projektu bez polohy. */
function Search({ a }: { a: BackdropAdder }) {
  return (
    <>
      <div class="tw-search">
        <Icon name="search" size={15} />
        <input
          type="text"
          autoFocus
          placeholder="Adresa nebo parcela"
          aria-label="Adresa nebo parcela"
          data-testid="add-search"
          maxLength={100}
          defaultValue={a.text}
          onInput={(e) => a.setText(e.currentTarget.value)}
          onKeyDown={(e) => e.key === 'Enter' && void a.search()}
        />
      </div>
      {a.places.length > 0 && (
        <div class="tw-hits" role="listbox" aria-label="Nalezená místa">
          {a.places.map((p, i) => (
            <button
              type="button"
              role="option"
              key={`${i}${p.name}`}
              aria-selected={i === a.picked}
              disabled={!!a.busy}
              data-testid="add-hit"
              onClick={() => void a.pick(i)}
            >
              <span>{p.name}</span>
              <small>{p.kind}</small>
            </button>
          ))}
        </div>
      )}
      <hr />
    </>
  );
}

function JobNote({ a, j }: { a: BackdropAdder; j: Job }) {
  const kind = j.tell ? 'warn' : j.state === 'ok' ? 'ok' : j.state === 'fail' ? 'bad' : undefined;
  return (
    <div data-testid={`add-job-${j.part}`}>
      <Note {...(kind && { kind })} icon={kind === 'ok' ? 'tpl-ok' : kind ? 'tpl-warn' : 'import'}>
        <b>{SITE_PART_NAMES[j.part]}</b>
        <br />
        {j.text}
        {j.state === 'fail' && !a.busy && (
          <>
            <br />
            <Button small testid={`add-retry-${j.part}`} onClick={() => void a.download()}>
              Zkusit znovu
            </Button>
          </>
        )}
      </Note>
    </div>
  );
}

function SheetPick({ a }: { a: BackdropAdder }) {
  return (
    <>
      <h5>Pro který výkres</h5>
      <div class="tw-seg" role="radiogroup" aria-label="Pro který výkres">
        {SITE_SHEETS.map((x) => (
          <button
            type="button"
            role="radio"
            key={x.key}
            aria-checked={a.sheet.key === x.key}
            disabled={!!a.busy}
            title={`${x.mark} ${x.name}`}
            data-testid={`add-sheet-${x.key}`}
            onClick={() => a.setSheet(x.key)}
          >
            {x.mark}
          </button>
        ))}
      </div>
      <p class="tw-hint">Výřez a jemnost se zvolí podle výkresu. Rámeček jde táhnout.</p>
    </>
  );
}

function Left({ a }: { a: BackdropAdder }) {
  const want = (part: SitePart) => (
    <Check
      on={a.want[part]}
      testid={`add-want-${part}`}
      disabled={!!a.busy}
      set={(on) => a.setWant(part, on)}
    >
      {SITE_PART_NAMES[part]}
    </Check>
  );
  return (
    <div class="tw-left">
      {!a.placed && <Search a={a} />}
      <SheetPick a={a} />
      <hr />
      <h5>Kresba</h5>
      {want('parcels')}
      {want('cadastre')}
      {want('names')}
      {want('survey')}
      <h5>Obrázky</h5>
      {want('photo')}
      {want('map')}
      {want('networks')}
      {a.want.picture && want('picture')}
      {a.jobs.length > 0 && (
        <>
          <hr />
          <h5>Stahování</h5>
          {a.jobs.map((j) => (
            <JobNote key={j.part} a={a} j={j} />
          ))}
        </>
      )}
      <span class="tw-space" />
      {a.error && (
        <div class="tw-error" role="alert" data-testid="add-error">
          <b>Teď to nejde</b>
          <span>{a.error}</span>
        </div>
      )}
      <Note icon="lock">
        Odejde jen {a.placed ? '' : 'hledaný text a '}výřez mapy, až stiskneš Stáhnout
        {a.placed ? '' : ' nebo Enter'}. Jména vlastníků se nestahují.
      </Note>
    </div>
  );
}

/** Digitální mapa: známá, jen když jsou parcely v projektu nebo přišla odpověď ČÚZK. */
function MapNote({ a }: { a: BackdropAdder }) {
  if (a.noMap)
    return (
      <div data-testid="add-no-map">
        <Note kind="warn" icon="tpl-warn">
          <b>Digitální katastrální mapa tu není.</b> {a.noMap} Ostré čáry a značky proto nejdou stáhnout.
          {!a.want.picture && (
            <>
              <br />
              <Button small testid="add-picture" disabled={!!a.busy} onClick={() => void a.usePicture()}>
                Stáhnout obrázek mapy
              </Button>
            </>
          )}
        </Note>
      </div>
    );
  if (!a.areas && !a.knownParcels.length)
    return <Note icon="info">Jestli tu je digitální katastrální mapa, se ukáže po stažení.</Note>;
  return (
    <Note kind="ok" icon="tpl-ok">
      <b>Digitální katastrální mapa tu je.</b> Hranice i čísla budou ostré čáry a texty.
    </Note>
  );
}

const metres = (m: number) => (m < 1 ? `${cz(m * 100, m * 100 < 20 ? 1 : 0)} cm` : `${cz(m, 1)} m`);

function Right({ a }: { a: BackdropAdder }) {
  const { mm, sharp } = a.dot;
  return (
    <div class="tw-right">
      <h5>Co přibude</h5>
      <div>
        <Value label="Výřez" testid="add-box">
          {Math.round(a.size.width)} × {Math.round(a.size.depth)} m
        </Value>
        <Value label="Měřítko výkresu">1 : {a.sheet.scale}</Value>
        {(a.want.photo || a.want.map) && (
          <Value label={a.want.photo ? 'Bod snímku' : 'Bod mapy'}>{metres(a.pixel)}</Value>
        )}
        <Value label="Přibude do projektu" testid="add-bytes">
          asi {cz(Math.max(0.1, a.bytes / 1e6), 1)} MB
        </Value>
      </div>
      <hr />
      {(a.want.parcels || a.want.cadastre || a.want.picture) && <MapNote a={a} />}
      {a.want.networks && (
        <div data-testid="add-networks-note">
          <Note kind="warn" icon="tpl-warn">
            <b>{NETWORK_WARNING.title}</b> Nenahrazují vyjádření správců.
          </Note>
        </div>
      )}
      {a.want.photo && (
        <Note icon="info">
          {sharp
            ? 'Snímek bude v tomto měřítku ostrý.'
            : `V měřítku 1 : ${a.sheet.scale} je snímek mírně neostrý (${cz(mm, 1)} mm na bod). Jemnější ČÚZK nemá.`}
        </Note>
      )}
      <hr />
      <Note icon="info">
        Zdroje: ČÚZK, CC BY 4.0{(a.want.networks || a.want.survey) && '; digitální technická mapa kraje'}. Na
        výkres se doplní samy.
      </Note>
    </div>
  );
}

export function AddDialog({ s }: { s: Session }) {
  const a = siteUi(s).adder;
  if (!a) return null;
  const some = Object.values(a.want).some(Boolean);
  const areas = (a.areas ?? s.model.site?.areas ?? []).map((x) => x.name).join(', ');
  // Něco už v projektu je, zbytek se nepovedl: okno jde zavřít, ne zrušit.
  const partly = a.jobs.some((j) => j.state === 'ok') && !a.busy;
  return (
    <Dialog
      title="Přidat podklady"
      testid="add-dialog"
      class="terrain-dialog"
      size="lg"
      modal
      note={a.placed ? `${areas ? `${areas} · ` : ''}podle polohy stavby` : 'projekt zatím nemá polohu'}
      onClose={() => closeAdd(s)}
      footStart={
        <Note kind="ok" icon="tpl-ok">
          Uloží se do projektu, dál funguje i bez internetu.
        </Note>
      }
      footEnd={
        <>
          <Button testid="add-cancel" onClick={() => closeAdd(s)}>
            {partly ? 'Zavřít' : 'Zrušit'}
          </Button>
          <Button
            kind="primary"
            testid="add-download"
            disabled={!a.center || !!a.busy || !some}
            onClick={() => void a.download()}
          >
            {a.busy === 'download' ? 'Stahuji…' : 'Stáhnout'}
          </Button>
        </>
      }
    >
      <Left a={a} />
      <AddMap a={a} />
      <Right a={a} />
    </Dialog>
  );
}
