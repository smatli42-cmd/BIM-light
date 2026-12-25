// Sekce Výškové pásy a Zakončení vrstev stěny (docs/maketa-editor-typu-ostatni.md, varianta A; akceptační list
// v docs/editor-typu-skladby.md). Pásy jsou shora dolů, nejvyšší je hlavní; každá úprava je jeden příkaz.
import { bandName, LAYER_WRAPS, type LayerWrap, type WallType } from '@bim-light/core';
import { Btn, Pick } from '../../field-picture/parts.tsx';
import { Icon } from '../../icons/Icon.tsx';
import { bandKey, wrapTile } from '../../layer-picture/index.ts';
import { Tiles } from '../shell/inputs.tsx';
import type { TypeSection } from '../shell/types.ts';
import { Note, Num, NumBox } from './controls.tsx';
import { compositionOptions, type LayerCtx } from './ctx.ts';
import { bandHeightId, RECESS_ID } from './fields.ts';
import { bandsSum, endsSum, WRAP_NAMES } from './summary.ts';

function BandTools({ c, i }: { c: LayerCtx; i: number }) {
  const split = () => void (c.run('wallType.splitBand', { bandIndex: i }) && c.setBand(i));
  const remove = () => void (c.run('wallType.removeBand', { bandIndex: i }) && c.setBand(Math.max(0, i - 1)));
  return (
    <div class="lt-tools">
      <Btn testid="band-split" title="Dva pásy se stejnými vrstvami" onClick={split}>
        <Icon name="split" size={14} />
        Rozdělit
      </Btn>
      <Btn testid="band-remove" kind="danger" title="Výšku převezme pás nad ním" onClick={remove}>
        <Icon name="trash" size={14} />
        Smazat
      </Btn>
    </div>
  );
}

function BandLine({ c, t, i }: { c: LayerCtx; t: WallType; i: number }) {
  const band = t.bands[i];
  const only = t.bands.length < 2;
  const on = c.band === i && !only;
  const name = bandName(t, i);
  return (
    <div class="lt-item">
      <div
        class={`fp-row lt-row lt-band${on ? ' on' : ''}`}
        data-k={only ? 'tot' : bandKey(i)}
        data-v="vy"
        data-testid={`band-row-${i + 1}`}
      >
        <button
          type="button"
          class="fp-lt-no"
          aria-pressed={on}
          title="Vybrat pás: jeho vrstvy ukáže Skladba a Řez"
          data-testid={`band-no-${i + 1}`}
          onClick={() => c.setBand(i)}
        >
          {i + 1}
        </button>
        <b>{name}</b>
        <Pick
          testid={`band-composition-${i + 1}`}
          value={band?.compositionId ?? ''}
          options={compositionOptions(c, band?.compositionId ?? '')}
          onPick={(compositionId) =>
            void (c.run('wallType.setComposition', { bandIndex: i, compositionId }) && c.setBand(i))
          }
        />
        {band?.height === null ? <span class="lt-rest">zbytek</span> : <NumBox c={c} id={bandHeightId(i)} />}
      </div>
      {on && <BandTools c={c} i={i} />}
    </div>
  );
}

export function bandsSection(c: LayerCtx, t: WallType): TypeSection {
  const rows = t.bands.map((_, i) => i).reverse();
  // Nový pás je těsně pod hlavním; rovnou se vybere.
  const add = () => void (c.run('wallType.addBand') && c.setBand(t.bands.length - 1));
  return {
    id: 'bands',
    icon: 'split',
    title: 'Výškové pásy',
    sum: bandsSum(t),
    view: 'vy',
    keys: `${rows.map(bandKey).join(' ')} bstep`,
    body: () => (
      <>
        <div class="lt-list">
          {rows.map((i) => (
            <BandLine key={i} c={c} t={t} i={i} />
          ))}
        </div>
        <Num c={c} id={RECESS_ID} />
        <div class="lt-end">
          <Btn testid="band-add" title="Pás 300 mm pod hlavním, se stejnými vrstvami" onClick={add}>
            <Icon name="tpl-plus" size={15} />
            Přidat pás
          </Btn>
        </div>
        <Note>
          Pásy se skládají odspodu, nejvyšší vyplní zbytek výšky. Bez pásů má stěna jednu skladbu po celé
          výšce.
        </Note>
      </>
    ),
  };
}

const tilesOf = (kind: 'opening' | 'end') =>
  LAYER_WRAPS.map((k) => [k, WRAP_NAMES[k], wrapTile(k, kind)] as const);

export function endsSection(c: LayerCtx, t: WallType): TypeSection {
  const set = (key: 'openings' | 'ends') => (v: string) =>
    void c.run('wallType.setWrap', { [key]: v as LayerWrap });
  return {
    id: 'ends',
    icon: 'extend',
    title: 'Zakončení vrstev',
    sum: endsSum(t),
    view: 'pl',
    keys: 'wop wopi wend',
    body: () => (
      <>
        <Tiles
          label="Povrch zahne do otvoru"
          testid="wrap-openings"
          k="wop wopi"
          v="pl"
          cols={4}
          items={tilesOf('opening')}
          value={t.wrapOpenings ?? 'both'}
          onPick={set('openings')}
        />
        <Tiles
          label="Povrch zahne přes volný konec"
          testid="wrap-ends"
          k="wend"
          v="pl"
          cols={4}
          items={tilesOf('end')}
          value={t.wrapEnds ?? 'both'}
          onPick={set('ends')}
        />
        <Note>
          Platí pro povrchy; jednotlivou vrstvu zapneš nebo vypneš ve Skladbě (Zalomit do ostění). Zateplení
          přes rám a tvar ostění nastavuje typ okna.
        </Note>
      </>
    ),
  };
}
