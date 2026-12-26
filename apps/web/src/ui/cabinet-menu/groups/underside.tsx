// Kolečka, nožky, nohy a podnož z AI pod dnem místo soklu (docs/maketa-menu-nabytku.md 3.8, etapy 3 a 7): výška, počet
// a odstupy, další tvary a cesta k AI. Skříň i sestava mají stejná pole (feet.ts).
import { bottomBoard, undersideOf, type CabinetFitting } from '@bim-light/core';
import { Num } from '../../cabinet-panel/fields.tsx';
import { PartPic } from '../../cabinet-panel/part-pic.tsx';
import type { MenuCtx } from '../ctx.ts';
import { cabinetFeet, moreFeet, onShape, toggleShape, type Feet } from '../feet.ts';
import { Act, Grid, Note, Section, Tabs, Tile } from '../parts.tsx';

const COUNTS = {
  feet: [
    ['4', '4 v rozích'],
    ['6', '6 i uprostřed'],
  ],
  base: [
    ['1', '1 pod celým'],
    ['2', '2 na koncích'],
  ],
} as const;
const TITLE = { caster: 'Kolečka', foot: 'Nožky', base: 'Podnož' } as const;

export function UndersideFields({ f }: { f: Feet }) {
  if (f.mixed)
    return (
      <Note>
        Kusy sestavy stojí každý na něčem jiném. Míry změníte u jednotlivého kusu, dlaždice nahoře dá všem
        stejné nohy.
      </Note>
    );
  const now = f.c && undersideOf(f.c);
  if (!now) return null;
  const set = (p: object) => f.set({ kind: now.kind, ...p });
  const base = now.kind === 'base';
  const mm = (key: 'height' | 'front' | 'rear' | 'side', label: string) => (
    <Num
      label={label}
      testid={`cm-under-${key}`}
      of={now.fittingId}
      value={now[key]}
      on={(v) => set({ [key]: v })}
    />
  );
  return (
    <Section title={now.kind === 'foot' && now.typeId ? 'Nohy' : TITLE[now.kind]}>
      <div class="cm-dnes">
        <div class="cp-row2">
          {mm('height', 'Výška')}
          {mm('front', 'Od čela')}
          {mm('rear', 'Od zad')}
          {mm('side', 'Od boku')}
        </div>
        <Tabs<string>
          testid="cm-under-count"
          label="Počet"
          value={base ? String(now.count) : now.count >= 6 ? '6' : '4'}
          items={COUNTS[base ? 'base' : 'feet']}
          on={(n) => set({ count: Number(n) })}
        />
        <Note>
          {`Odstup je ${now.typeId ? 'ke kraji tvaru' : 'k ose'}. Celková výška zůstává, korpus je o ně nižší.`}
        </Note>
      </div>
    </Section>
  );
}

/** Nohy a podnože projektu a zbylé vzory; bez nich jen cesta k AI. */
export function MoreFeet({ f, onAi }: { f: Feet; onAi: () => void }) {
  const m = f.s.model;
  const list = moreFeet(m);
  return (
    <Section title="Další nohy a podnože">
      <Grid>
        {list.map((t) => (
          <Tile
            key={t.id}
            testid={`cm-feet-${t.id}`}
            name={t.name}
            note={t.own ? 'můj díl' : 'vzor'}
            pic={<PartPic m={m} id={t.id} />}
            on={onShape(f, t.id)}
            run={() => void toggleShape(f, t.kind, t.id)}
          />
        ))}
      </Grid>
      <div class="cm-tlac">
        <Act testid="cm-feet-ai" run={onAi}>
          Vlastní noha nebo podnož od AI
        </Act>
      </div>
    </Section>
  );
}

/** Kování pod dnem korpusu nastavuje cabinet.setUnderside, ne samostatné kování. */
export const isUnderside = ({ c }: MenuCtx, f: CabinetFitting) =>
  f.host === bottomBoard(c)?.id && undersideOf(c)?.fittingId === f.id;

export const UndersidePage = ({ x }: { x: MenuCtx }) => <UndersideFields f={cabinetFeet(x.s, x.c)} />;
