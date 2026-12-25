// Info box situace: přípojky nakreslené v programu (maketa SI1), jejich údaje, ochranné pásmo a pozemky pod vedením.
import {
  crossings,
  NETWORK_LAYERS,
  suggestedAffected,
  utilityLength,
  utilityName,
  UTILITY_PURPOSES,
  viewBackdrops,
  zoneOf,
  zoneRules,
  type SiteUtility,
  type View,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { drawUtility, pickUtility, siteUi, type UtilityDraft } from '../../session/site-ui.ts';
import { Group, Row } from '../infopanel/parts.tsx';
import { Button } from '../kit/Button.tsx';
import { Check, cz, readNumber, Value } from '../terrain/parts.tsx';
import { setBackdrop } from './BackdropList.tsx';

/** Číslo, které smí chybět; prázdné pole údaj vymaže. */
function Optional(p: { value: number | undefined; testid: string; unit: string; hint: string; set: (v: number | null) => void }) {
  const text = p.value === undefined ? '' : String(p.value).replace('.', ',');
  return (
    <span class="tw-meters">
      <input
        type="text"
        key={text}
        defaultValue={text}
        placeholder={p.hint}
        data-testid={p.testid}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        onBlur={(e) => {
          const t = e.currentTarget.value.trim();
          const v = t ? readNumber(t) : null;
          if (t === text) return;
          if (t && v === null) e.currentTarget.value = text;
          else p.set(v);
        }}
      />
      {p.unit}
    </span>
  );
} // prettier-ignore

/** Nabídka druhu vedení: přípojky a za nimi přeložky. */
function KindSelect(p: { value: UtilityDraft; testid: string; set: (d: UtilityDraft) => void }) {
  return (
    <select
      data-testid={p.testid}
      aria-label="Druh přípojky"
      value={`${p.value.purpose}/${p.value.kind}`}
      onChange={(e) => {
        const [purpose, kind] = e.currentTarget.value.split('/') as [UtilityDraft['purpose'], UtilityDraft['kind']];
        p.set({ purpose, kind });
      }}
    >
      {UTILITY_PURPOSES.flatMap((purpose) =>
        NETWORK_LAYERS.map((kind) => (
          <option key={purpose + kind} value={`${purpose}/${kind}`}>
            {utilityName({ purpose, kind })}
          </option>
        )),
      )}
    </select>
  );
} // prettier-ignore

/** Pozemky pod vedením, které ještě nejsou dotčené: označí je až uživatel. */
export function SuggestedAffected({ s }: { s: Session }) {
  const ids = suggestedAffected(s.model);
  if (!ids.length) return null;
  const names = ids.map((id) => s.model.site?.parcels.find((p) => p.id === id)?.number ?? '').sort();
  return (
    <div class="sp-suggest" data-testid="utility-suggested">
      <p class="tw-hint">
        Přípojky vedou přes: <b>{names.join(', ')}</b>
      </p>
      <Button
        small
        testid="utility-suggested-mark"
        onClick={() => s.run('site.setParcelRole', { parcelIds: ids, role: 'affected' })}
      >
        Označit jako dotčené
      </Button>
    </div>
  );
}

export function Utilities({ s, v }: { s: Session; v: View }) {
  const list = s.model.site?.utilities ?? [];
  const ui = siteUi(s);
  const backdrops = viewBackdrops(s.model, v);
  const on = (id: string) => !!backdrops.find((b) => b.id === id)?.visible;
  const drawing = ui.drawIn === v.id;
  const start = () => {
    if (ui.tableOf === v.id) ui.tableOf = null;
    drawUtility(s, drawing ? null : v.id);
  };
  return (
    <Group
      s={s}
      k={list.length ? 'sit-pripojky' : 'sit-pripojky-prazdne'}
      icon="draft-line"
      title="Moje přípojky"
      sum={list.length ? 'kreslené v programu' : 'zatím žádná'}
    >
      {list.length > 0 && (
        <div data-testid="utility-list">
          {list.map((u) => (
            <button
              type="button"
              key={u.id}
              class={`sp-own${u.id === ui.utilityId ? ' on' : ''}`}
              data-testid={`utility-${u.kind}`}
              onClick={() => pickUtility(s, u.id)}
            >
              <span>{utilityName(u)}</span>
              <b>{cz(utilityLength(u), 1)} m</b>
            </button>
          ))}
        </div>
      )}
      {list.length > 0 && (
        <>
          <Check on={on('utilities')} testid="utilities-on" set={(visible) => setBackdrop(s, v, 'utilities', { visible })}>
            Ukázat přípojky
          </Check>
          <Check on={on('zones')} testid="zones-on" set={(visible) => setBackdrop(s, v, 'zones', { visible })}>
            Ochranná pásma
          </Check>
        </>
      )}
      <SuggestedAffected s={s} />
      <div class="sp-btns sp-draw">
        <KindSelect value={ui.next} testid="utility-next" set={(next) => ((ui.next = next), s.changed())} />
        <Button testid="utility-draw" onClick={start}>
          {drawing ? 'Ukončit' : 'Nakreslit'}
        </Button>
      </div>
    </Group>
  );
} // prettier-ignore

/** Ochranné pásmo: předpis, výběr druhu vedení a ruční hodnota. */
function Zone({ u, set }: { u: SiteUtility; set: (patch: object) => void }) {
  const { side, law, note, unverified } = zoneOf(u);
  const rules = zoneRules(u.kind);
  return (
    <>
      {rules.length > 1 && (
        <Row label="Vedení">
          <select
            data-testid="utility-zone-key"
            value={u.zoneKey ?? rules[0]?.key}
            onChange={(e) => set({ zoneKey: e.currentTarget.value, zone: null })}
          >
            {rules.map((r) => (
              <option key={r.key} value={r.key}>
                {r.label}
              </option>
            ))}
          </select>
        </Row>
      )}
      <Row label="Ochranné pásmo">
        <Optional
          value={u.zone}
          testid="utility-zone"
          unit="m"
          hint={side === null ? 'nestanoveno' : cz(side, 1)}
          set={(zone) => set({ zone })}
        />
      </Row>
      <p class="tw-hint" data-testid="utility-law">
        Na každou stranu, {law}
        {unverified && ' (neověřeno)'}.{note && ` ${note}`}
      </p>
    </>
  );
}

/** Vybraná přípojka. */
export function UtilityPart({ s, u }: { s: Session; u: SiteUtility }) {
  const set = (patch: object) => void s.run('site.updateUtility', { utilityId: u.id, ...patch });
  const under = crossings(s.model).filter((c) => c.utility.id === u.id);
  return (
    <Group s={s} k="sit-pripojka" icon="brush" title={utilityName(u)} sum={`délka ${cz(utilityLength(u), 1)} m`}>
      <Row label="Druh">
        <KindSelect value={u} testid="utility-kind" set={set} />
      </Row>
      <Row label="Průměr DN">
        <Optional value={u.dn} testid="utility-dn" unit="mm" hint="neuveden" set={(dn) => set({ dn })} />
      </Row>
      <Row label="Hloubka dna">
        <Optional value={u.depth} testid="utility-depth" unit="m" hint="neuvedena" set={(depth) => set({ depth })} />
      </Row>
      <Zone u={u} set={set} />
      {under.map((c) => (
        <Value key={c.parcel.id} label={`Pozemek ${c.parcel.number}`}>
          {cz(c.length, 1)} m
        </Value>
      ))}
      <Button small testid="utility-delete" onClick={() => s.run('site.deleteUtility', { utilityIds: [u.id] })}>
        Smazat přípojku
      </Button>
    </Group>
  );
} // prettier-ignore
