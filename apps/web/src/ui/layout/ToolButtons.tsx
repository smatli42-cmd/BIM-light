// Skupiny tlačítek nástrojů s ikonou (paleta C i lišta příkazů B). Ve 3D okně jsou nástroje, které tam
// nejdou, zašedlé s bublinou „ve 3D zatím nejde“ (view3d/tool-3d.ts).
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import { is3DFocused } from '../../view3d/state.ts';
import { NOT_IN_3D, TOOLS_3D } from '../../view3d/tool-3d.ts';
import { IconButton } from '../icons/Icon.tsx';
import { WallTypePick } from './QuickPick.tsx';
import { describeTool, type ToolDef } from './tool-defs.ts';
import { PaletteFlyout } from './PaletteFlyout.tsx';

export function ToolGroups({ s, groups }: { s: Session; groups: readonly (readonly ToolDef[])[] }) {
  const in3d = is3DFocused(s);
  return (
    <>
      {groups
        .map((g) => g.filter((d) => !d.flag || flag(d.flag)))
        .filter((g) => g.length)
        .map((g, i) => (
          <div class="tool-group" key={i}>
            {g.map((d) => {
              if (d.flyout)
                return <PaletteFlyout key={d.flyout} s={s} group={d.flyout} label={d.label ?? ''} />;
              const info = describeTool(s, d);
              const off = in3d && !TOOLS_3D.has(d.tool);
              const button = (
                <IconButton
                  key={d.tool}
                  icon={d.icon}
                  label={off ? `${info.label} – ${NOT_IN_3D}` : info.label}
                  shortcut={info.key}
                  description={info.description}
                  testid={`tool-${d.tool}`}
                  pressed={s.tool.id === d.tool || !!d.also?.includes(s.tool.id)}
                  disabled={off}
                  onClick={() => s.setTool(d.tool)}
                />
              );
              return d.tool === 'wall' ? (
                <WallTypePick key={d.tool} s={s}>
                  {button}
                </WallTypePick>
              ) : (
                button
              );
            })}
          </div>
        ))}
    </>
  );
}
