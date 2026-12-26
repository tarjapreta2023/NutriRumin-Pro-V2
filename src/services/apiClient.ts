// Cliente das rotas /api/* (servidor Express/Gemini).
//
// No APK (Capacitor) não há servidor: o fetch para /api/... cai no
// fallback de arquivos locais e devolve o index.html com status 200.
// Chamar response.json() nisso gera o erro cru:
//   Unexpected token '<', "<!doctype "... is not valid JSON
// Aqui a resposta é lida como texto e validada antes do parse, para
// mostrar uma mensagem amigável em vez do erro de sintaxe.

export const IA_INDISPONIVEL_MSG =
  'IA indisponível offline/sem servidor. Esta função precisa do servidor do NutriRumin conectado à internet. O restante do app (cadastros e banco local) continua funcionando normalmente.';

export class IaIndisponivelError extends Error {
  constructor() {
    super(IA_INDISPONIVEL_MSG);
    this.name = 'IaIndisponivelError';
  }
}

function pareceHtml(texto: string): boolean {
  const t = texto.trimStart().toLowerCase();
  return t.startsWith('<!doctype') || t.startsWith('<html') || t.startsWith('<');
}

/**
 * POST JSON para uma rota /api/* e devolve o JSON da resposta.
 * Lança IaIndisponivelError quando não há servidor respondendo
 * (offline, APK sem backend, resposta HTML) e Error com a mensagem
 * do servidor quando ele responde um erro em JSON.
 */
export async function postApiJson<T = any>(path: string, body: unknown, erroPadrao: string): Promise<T> {
  let response: Response;
  try {
    const base = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
    const appKey = import.meta.env.VITE_API_SHARED_SECRET || '';
    response = await fetch(`${base}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(appKey ? { 'X-NutriRumin-Key': appKey } : {}) },
      body: JSON.stringify(body),
    });
  } catch {
    // Sem rede / servidor inacessível.
    throw new IaIndisponivelError();
  }

  const texto = await response.text().catch(() => '');
  const contentType = response.headers.get('content-type') || '';

  // Fallback do Capacitor (index.html) ou qualquer página HTML:
  // não é a API respondendo.
  if (pareceHtml(texto) || (texto && !contentType.includes('json') && !texto.trimStart().startsWith('{') && !texto.trimStart().startsWith('['))) {
    throw new IaIndisponivelError();
  }

  let data: any = null;
  if (texto) {
    try {
      data = JSON.parse(texto);
    } catch {
      throw new IaIndisponivelError();
    }
  }

  if (!response.ok) {
    throw new Error((data && data.error) || erroPadrao);
  }
  return data as T;
}
