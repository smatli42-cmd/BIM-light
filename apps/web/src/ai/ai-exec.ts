// Provedení volání nástroje od AI (K6): jméno z API (stair_create) → nástroj sady (stair.create), volání přes
// sezení AI nad kopií modelu (jádro, registr – základy 6, 15) a výsledek jako tool_result. Chyba jádra jde AI
// zpět jako výsledek s is_error, aby se opravila sama. Kresba (drawing.render) se posílá jako obrázek PNG,
// když je k dispozici převod (v prohlížeči canvas); jinak jen popis slovy.
import { toToolName, withToolNames, type AiSession, type ToolDescription } from '@bim-light/core';
import type {
  BetaImageBlockParam,
  BetaTextBlockParam,
  BetaToolResultBlockParam,
  BetaToolUseBlock,
} from '@anthropic-ai/sdk/resources/beta/messages/messages';

/** SVG → PNG v base64 (bez hlavičky data:). */
export type ToPng = (svg: string, width: number, height: number) => Promise<string>;

export class ToolRunner {
  private readonly byApi = new Map<string, string>();
  private readonly known: Set<string>;

  constructor(
    private readonly session: AiSession,
    tools: readonly ToolDescription[],
    private readonly toPng: ToPng | null,
  ) {
    for (const t of tools) this.byApi.set(toToolName(t.name), t.name);
    this.known = new Set(tools.map((t) => t.name));
  }

  /** Jméno nástroje sady k jménu z API (pro výpis v okně). */
  nameOf(apiName: string): string {
    return this.byApi.get(apiName) ?? apiName;
  }

  /** Výsledek ke každému volání – i neočekávaná výjimka jde AI zpět jako chyba (jinak by rozhovor zůstal
   *  s tool_use bez tool_result a API by další dotaz odmítlo). */
  async run(block: BetaToolUseBlock): Promise<BetaToolResultBlockParam> {
    try {
      return await this.tryRun(block);
    } catch (e) {
      return error(block.id, 'exception', e instanceof Error ? e.message : String(e));
    }
  }

  private async tryRun(block: BetaToolUseBlock): Promise<BetaToolResultBlockParam> {
    const id = block.id;
    const name = this.byApi.get(block.name);
    if (!name) return error(id, 'unknown-tool', `Nástroj ${block.name} neexistuje (seznam nástrojů)`);
    const input = block.input && typeof block.input === 'object' ? block.input : {};
    const r = this.session.call(name, input);
    if (!r.ok) return error(id, r.error?.code ?? 'error', r.error?.message ?? 'Chyba');
    if (name === 'drawing.render') return this.image(id, r.data);
    return {
      type: 'tool_result',
      tool_use_id: id,
      content: JSON.stringify(withToolNames(r.data, this.known)),
    };
  }

  private async image(id: string, data: unknown): Promise<BetaToolResultBlockParam> {
    const d = data as { svg: string; width: number; height: number; caption: string; kind: string };
    const info: BetaTextBlockParam = {
      type: 'text',
      text: JSON.stringify({ kind: d.kind, width: d.width, height: d.height, caption: d.caption }),
    };
    if (!this.toPng) return { type: 'tool_result', tool_use_id: id, content: [info] };
    try {
      const png = await this.toPng(d.svg, d.width, d.height);
      const img: BetaImageBlockParam = {
        type: 'image',
        source: { type: 'base64', media_type: 'image/png', data: png },
      };
      return { type: 'tool_result', tool_use_id: id, content: [img, info] };
    } catch {
      const note: BetaTextBlockParam = { type: 'text', text: 'Obrázek se nepodařilo převést; jen popis.' };
      return { type: 'tool_result', tool_use_id: id, content: [info, note] };
    }
  }
}

function error(id: string, code: string, message: string): BetaToolResultBlockParam {
  return {
    type: 'tool_result',
    tool_use_id: id,
    is_error: true,
    content: JSON.stringify({ ok: false, error: { code, message } }),
  };
}
