// Vzor čalounění společného sedáku a opěráku (STAV-calouneni 8): bez vzoru je hladká pěna jako dosud, vzory stejné
// jako u dílce skříně. Vše příkaz assembly.updateSharedPart { upholstery }; info box i editor sestavy mají stejná pole.
import { sharedPattern, type Cabinet } from '@bim-light/core';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import { UpholsteryMaterials } from '../cabinet-editor/UpholsteryFields.tsx';
import { Step } from '../cabinet-panel/fields.tsx';
import { PatternTiles } from '../cabinet-panel/upholstery-tiles.tsx';
import '../../styles/cabinet-panel.css';
import '../../styles/cabinet-fields.css';
import '../../styles/cabinet-pics.css';
import '../../styles/cabinet-e4.css';

export function SharedUpholstery({ s, c }: { s: Session; c: Cabinet }) {
  const now = sharedPattern(c);
  if (!now && !flag('calouneni')) return null;
  const set = (upholstery: object | null) => s.run('assembly.updateSharedPart', { id: c.id, upholstery });
  const cols = now?.cols ?? 1;
  return (
    <div class="uph" data-testid="shared-upholstery">
      <PatternTiles
        m={s.model}
        typeId={now?.typeId}
        plain="Hladká pěna"
        testid="shared-pattern"
        on={(template) => set(template ? { template } : null)}
      />
      {now && (
        <>
          <Step
            label="Polí vedle sebe"
            testid="shared-cols"
            value={cols}
            min={1}
            max={20}
            on={(v) => set({ cols: v })}
          />
          <UpholsteryMaterials
            s={s}
            type={now.typeId ? s.model.itemTypes[now.typeId] : undefined}
            noBase
            testid="shared"
            on={(role, id) => set({ materials: { [role]: id } })}
          />
        </>
      )}
    </div>
  );
}
