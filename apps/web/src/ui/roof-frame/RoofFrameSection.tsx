// Sekce Krov v info boxu vybrané střechy (S4b, koncepce rozhraní část 1 bod 3): bez krovu tlačítko
// „Vytvořit krov…“, s krovem časté údaje (pole s `where` info box / obojí z popisu parametrů jádra, každá
// změna = roofFrame.update), počet trámů a zamčených, „Nastavení krovu…“ (také dvojklik, Ctrl+T),
// „Vrátit vše generátoru“ a „Smazat krov“.
import {
  FRAME_FIELDS,
  FRAME_TABS,
  frameBeams,
  frameOfRoof,
  TRUSS_DEFAULTS,
  type Roof,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';
import { FrameFields } from './FrameFields.tsx';
import { openFrameDialog } from '../../session/frame-dialog.ts';

export function RoofFrameSection({ s, roof }: { s: Session; roof: Roof }) {
  const frame = frameOfRoof(s.model, roof.id);
  const open = () => openFrameDialog(s, roof.id);
  if (!frame)
    return (
      <Section title="Krov" info="Generátor krovu z rovin střechy: krokve, vaznice, kleštiny, nároží.">
        <button data-testid="roof-frame-create" onClick={open}>
          Vytvořit krov…
        </button>
      </Section>
    );
  const beams = frameBeams(s.model, frame.id);
  const locked = beams.filter((b) => b.generator?.locked).length;
  const elevation = s.model.storeys[roof.storeyId]?.elevation ?? 0;
  const set = (key: string, v: unknown) => s.run('roofFrame.update', { roofId: roof.id, [key]: v });
  return (
    <Section
      title="Krov"
      info="Trámy krovu se přepočítají při změně střechy; ručně upravený trám se zamkne (zámeček v půdorysu)."
    >
      <div class="ib-row">
        <span class="muted">Trámů / zamčených</span>
        <strong data-testid="roof-frame-count">
          {beams.length} / {locked}
        </strong>
      </div>
      {FRAME_TABS.map((t) => (
        <FrameFields
          key={t.part}
          model={s.model}
          fields={FRAME_FIELDS.filter((f) => f.tab === t.part && f.where !== 'dialog')}
          values={{ ...TRUSS_DEFAULTS, ...frame.settings }}
          elevation={elevation}
          set={set}
        />
      ))}
      <button data-testid="roof-frame-settings" onClick={open}>
        Nastavení krovu… <kbd>Ctrl+T</kbd>
      </button>
      <FrameActions s={s} roof={roof} restorable={!!locked || !!frame.removed.length} />
    </Section>
  );
}

function FrameActions({ s, roof, restorable }: { s: Session; roof: Roof; restorable: boolean }) {
  return (
    <>
      <button
        data-testid="roof-frame-drawings"
        title="Pohled Půdorys krovu se značkami pozic a řez Příčná vazba s kótami; výpis řeziva = výkaz Kusovník krovu"
        onClick={() => s.run('roofFrame.drawings', { roofId: roof.id })}
      >
        Výkresy krovu (půdorys, příčná vazba)
      </button>
      <button
        data-testid="roof-frame-lock"
        title="Stávající zaměřený krov: generátor trámy nepřepočítá ani při změně střechy"
        onClick={() => s.run('roofFrame.lock', { roofId: roof.id })}
      >
        Zamknout vše (zaměřený krov)
      </button>
      <button
        data-testid="roof-frame-restore"
        disabled={!restorable}
        onClick={() => s.run('roofFrame.update', { roofId: roof.id, restoreAll: true })}
      >
        Vrátit vše generátoru
      </button>
      <button
        data-testid="roof-frame-delete"
        onClick={() => s.run('roofFrame.delete', { roofIds: [roof.id] })}
      >
        Smazat krov
      </button>
    </>
  );
}
