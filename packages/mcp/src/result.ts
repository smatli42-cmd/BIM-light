// Tvar odpovědi nástroje mostu pro klienta MCP: text (JSON) nebo obrázek; chyba jako { ok: false, error }.
export type McpContent = { type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string };

export interface McpResult {
  [key: string]: unknown;
  content: McpContent[];
  isError?: boolean;
}

export const text = (data: unknown): McpContent => ({ type: 'text', text: JSON.stringify(data) });
export const error = (code: string, message: string): McpResult => ({
  content: [text({ ok: false, error: { code, message } })],
  isError: true,
});
