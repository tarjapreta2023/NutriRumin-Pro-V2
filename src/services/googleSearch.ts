import { Food } from '../types';
import { REFERENCE_INGREDIENTS } from '../data/referenceIngredients';
import { INITIAL_FOODS } from '../constants';

const CSE_API_KEY = (import.meta as any).env.VITE_GOOGLE_API_KEY || '';
const CSE_CX = (import.meta as any).env.VITE_GOOGLE_CSE_ID || '';

function findReferenceFood(query: string): Food | null {
  const normalize = (str: string) =>
    str
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();

  const q = normalize(query);
  const allRefs = [...REFERENCE_INGREDIENTS, ...INITIAL_FOODS];

  // 1. Exact match
  const exact = allRefs.find(r => normalize(r.nome) === q);
  if (exact) return exact;

  // 2. Starts with or includes
  const contains = allRefs.find(r => {
    const rName = normalize(r.nome);
    return rName.includes(q) || q.includes(rName);
  });
  if (contains) return contains;

  // 3. Significant token match
  const keywords = q.split(/\s+/).filter(w => w.length >= 3 && !['para', 'com', 'sem', 'grao', 'in'].includes(w));
  if (keywords.length > 0) {
    const tokenMatch = allRefs.find(r => {
      const rName = normalize(r.nome);
      return keywords.some(k => rName.includes(k));
    });
    if (tokenMatch) return tokenMatch;
  }

  return null;
}

async function extractWithAI(snippet: string, nome: string): Promise<any | null> {
  try {
    const res = await fetch("/api/gemini/search-food", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nome, snippet }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || "Falha ao estimar valores bromatológicos.");
    }

    return await res.json();
  } catch (error) {
    console.warn('[Gemini Search] Não foi possível consultar IA:', error instanceof Error ? error.message : error);
    throw error;
  }
}

export async function buscarAlimentoPorGoogle(nome: string): Promise<Food | null> {
  const trimmedName = nome.trim();
  if (!trimmedName) return null;

  const cacheKey = `aisearch_${trimmedName.toLowerCase()}`;
  const cached = localStorage.getItem(cacheKey);
  
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch (e) {
      console.warn('Erro ao decodificar cache de alimento:', e);
    }
  }

  let allSnippets = 'INTERNAL_KNOWLEDGE';
  let usingCSE = false;

  if (CSE_API_KEY && CSE_CX) {
    try {
      const url = `https://customsearch.googleapis.com/customsearch/v1?key=${CSE_API_KEY}&cx=${CSE_CX}&num=10&q=${encodeURIComponent(trimmedName)}+composição+bromatológica+feed+nutrition+nutrientes+NRC+NASEM`;
      const r = await fetch(url);
      
      if (r.ok) {
        const json = await r.json();
        if (json.items && json.items.length) {
          allSnippets = json.items.slice(0, 10).map((item: any, i: number) => `Result ${i+1}: ${item.title} - ${item.snippet || ''}`).join('\n');
          usingCSE = true;
        }
      }
    } catch (e) {
      console.warn('Google CSE search failed, falling back to AI internal knowledge.', e);
    }
  }

  const nameToId = (n: string) => n.trim().toLowerCase().replace(/[^a-z0-9]/g, '_') + (usingCSE ? '' : '_ai');

  try {
    // Attempt AI extraction via server
    const valores = await extractWithAI(allSnippets, trimmedName);

    if (valores) {
      const alimento: Food = {
        id: nameToId(trimmedName),
        nome: trimmedName,
        cat: valores.cat || 'volumoso', 
        icon: usingCSE ? '🔍' : '✨',
        isGoogle: true,
        PB: Number(valores.PB || 0),
        MS: Number(valores.MS || 0),
        FDN: Number(valores.FDN || 0),
        FDA: Number(valores.FDA || 0),
        EM: Number(valores.EM  || 0),
        ENl: Number(valores.ENl || 0),
        ENm: Number(valores.ENm || 0),
        ENg: Number(valores.ENg || 0),
        Ca: Number(valores.Ca  || 0),
        P:  Number(valores.P   || 0),
        preco: Number(valores.preco || 0.50)
      };

      localStorage.setItem(cacheKey, JSON.stringify(alimento));
      return alimento;
    }
  } catch (error) {
    // If AI failed (e.g. leaked key 403, offline, or network error), attempt smart reference fallback
    const matchedRef = findReferenceFood(trimmedName);
    if (matchedRef) {
      console.info(`[NutriRumin] Utilizando composição oficial NASEM/NRC para "${trimmedName}" (${matchedRef.nome}) como contingência.`);
      const fallbackFood: Food = {
        ...matchedRef,
        id: nameToId(trimmedName),
        nome: `${trimmedName} (Ref. NASEM)`,
        isReference: true,
        isGoogle: false
      };
      localStorage.setItem(cacheKey, JSON.stringify(fallbackFood));
      return fallbackFood;
    }

    // If no reference match could be made, propagate clean error
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('leaked') || msg.includes('revogada') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
      throw new Error(
        'Sua chave da API do Gemini precisa ser atualizada no AI Studio (Secrets). ' +
        'Você também pode selecionar este alimento diretamente na "Biblioteca NASEM 2021" ou cadastrá-lo manualmente.'
      );
    }
    throw error;
  }

  return null;
}

