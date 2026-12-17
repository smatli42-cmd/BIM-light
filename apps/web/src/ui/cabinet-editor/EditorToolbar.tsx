// Lišta ikon editoru skříně nad pohledem (připomínka uživatele 2026-12-11 / 6): dělení, obsah přihrádky,
// sloučit / srovnat, pant čela, úchytka, kóta, smazat a zámek. Seznam nástrojů je v toolbar-tools.ts; s přepínačem
// rozhrani-editory ho místo lišty ukazuje paleta vlevo (EditorPalette.tsx).
import type { Cabinet } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { editorToolOn, selectEditorTool } from '../../session/cabinet-tools.ts';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';
import type { SplitMode } from './one-actions.ts';
import { PaletteBar } from './PaletteBar.tsx';
import { TemplatePick } from './TemplatePick.tsx';
import { FaceToolPick } from './FaceToolPick.tsx';
import { toolGroups } from './toolbar-tools.ts';

export function EditorToolbar({ s, c }: { s: Session; c: Cabinet }) {
  const [mode, setMode] = useState<SplitMode>('board');
  const toggle = (m: SplitMode) => setMode(mode === m ? 'board' : m);
  return (
    <div class="cab-toolbar" role="toolbar" aria-label="Úpravy skříně" data-testid="cab-toolbar">
      <IconButton
        icon="select"
        label="Vybrat (Esc): vypne nástroj Kóta / Na plochu, klik vybírá dílce, přihrádky a kóty"
        testid="tb-select"
        pressed={!editorToolOn(c.id)}
        onClick={() => selectEditorTool(s, c.id)}
      />
      <IconButton
        icon="cab-front-only"
        label="Rozdělit jen dvířka: Rozdělit pak udělá jen spáru v čele (třeba dvoje dvířka nad sebou), uvnitř nepřibude police ani příčka"
        testid="tb-front-only"
        pressed={mode === 'front'}
        onClick={() => toggle('front')}
      />
      {toolGroups(s, c, mode).map((group, i) => (
        <span key={i} class="cab-toolgroup">
          {group.map((t) => (
            <IconButton
              key={t.testid}
              icon={t.icon}
              label={t.label}
              testid={t.testid}
              pressed={t.pressed}
              onClick={t.run}
            />
          ))}
        </span>
      ))}
      <FaceToolPick s={s} c={c} />
      <PaletteBar s={s} c={c} />
      <TemplatePick s={s} c={c} />
    </div>
  );
}
