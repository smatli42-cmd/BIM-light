// Úvodní formulář nové skříně v editoru (připomínka uživatele 2026-12-11 / 3): rozměry, tloušťka desek,
// sokl a záda; změna pole hned přestaví skříň v pohledech editoru (session/cabinet-intro.ts).
import { cancelIntro, finishIntro, updateIntro, type CabinetForm } from '../../session/cabinet-intro.ts';
import type { Session } from '../../session/session.ts';
import { IntroCheck, IntroNumber, TypeIntro } from '../type-editor/TypeIntro.tsx';

export function CabinetIntro({ s, f }: { s: Session; f: CabinetForm }) {
  const set = (patch: Partial<CabinetForm>) => updateIntro(s, patch);
  return (
    <TypeIntro
      title="Nová skříň"
      note="Základ korpusu; police, dvířka a zásuvky přidáš v editoru. Změna se hned ukáže v pohledech."
      testid="cab-intro"
      onCreate={() => finishIntro(s)}
      onCancel={() => cancelIntro(s)}
    >
      <IntroNumber label="Šířka (mm)" testid="new-cab-width" value={f.width} on={(v) => set({ width: v })} />
      <IntroNumber
        label="Výška (mm)"
        testid="new-cab-height"
        value={f.height}
        on={(v) => set({ height: v })}
      />
      <IntroNumber
        label="Hloubka (mm)"
        testid="new-cab-depth"
        value={f.depth}
        on={(v) => set({ depth: v })}
      />
      <IntroNumber
        label="Tloušťka desek (mm)"
        testid="new-cab-thickness"
        value={f.thickness}
        on={(v) => set({ thickness: v })}
      />
      <IntroCheck label="Sokl" testid="new-cab-plinth-on" on={f.plinthOn} set={(v) => set({ plinthOn: v })} />
      <IntroNumber
        label="Výška soklu (mm)"
        testid="new-cab-plinth"
        value={f.plinth}
        off={!f.plinthOn}
        on={(v) => set({ plinth: v })}
      />
      {f.plinthOn && (
        <IntroCheck
          label="Předsazený sokl (přes celou šířku, v líci dvířek)"
          testid="new-cab-plinth-flush"
          on={f.plinthFlush}
          set={(v) => set({ plinthFlush: v })}
        />
      )}
      <IntroCheck label="Záda" testid="new-cab-back" on={f.back} set={(v) => set({ back: v })} />
    </TypeIntro>
  );
}
