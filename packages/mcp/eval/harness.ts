// Hráč zkušebních zadání (etapa K0): volá nástroje mostu přesně jako klient MCP – jménem MCP a JSON –, aby
// deterministický běh bez AI ověřil, že nástroje na zadání stačí.
import type { Bridge, McpResult } from '../src/bridge.ts';

export class ToolError extends Error {
  constructor(
    readonly tool: string,
    readonly code: string,
    message: string,
  ) {
    super(`${tool}: ${message}`);
  }
}

/** Text JSON z odpovědi nástroje (u obrázku druhý díl). */
export function payload(r: McpResult): unknown {
  const t = r.content.find((c) => c.type === 'text');
  return t && t.type === 'text' ? (JSON.parse(t.text) as unknown) : null;
}

export class Player {
  /** Volání v pořadí (jméno nástroje) – zápis průběhu pro ruční porovnání s AI. */
  readonly log: string[] = [];
  readonly images: { name: string; png: Buffer }[] = [];

  constructor(private readonly bridge: Bridge) {}

  raw(tool: string, args: Record<string, unknown> = {}): McpResult {
    this.log.push(tool);
    return this.bridge.callTool(tool, JSON.parse(JSON.stringify(args)) as Record<string, unknown>);
  }

  /** Zavolá nástroj; chyba nástroje = výjimka s kódem. */
  call<T = Record<string, unknown>>(tool: string, args: Record<string, unknown> = {}): T {
    const r = this.raw(tool, args);
    const data = payload(r) as T & { error?: { code: string; message: string } };
    if (r.isError) throw new ToolError(tool, data.error?.code ?? '?', data.error?.message ?? '?');
    const img = r.content.find((c) => c.type === 'image');
    if (img && img.type === 'image') this.images.push({ name: tool, png: Buffer.from(img.data, 'base64') });
    return data;
  }
}
