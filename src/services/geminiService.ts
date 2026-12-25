import { Animal, Food, DietItem } from '../types';

export interface ECCAnalysis {
  ecc: number;
  classificacao: string;
  pontos: string;
  recomendacao: string;
}

export interface ECCDietAdjustmentRecommendation {
  diagnostico: string;
  estrategia: string;
  dietaSugerida: DietItem[];
  ganhoEsperado: string;
}

export interface AnimalDietProfile {
  id?: string;
  brinco?: string;
  nome?: string;
  tipo?: 'leite' | 'corte' | 'dupla';
  raca?: string;
  peso: number;
  ecc: number;
  producao?: number;
  metaProducao?: number;
  status?: string;
  fase?: string;
  del?: number;
  gest?: number;
  paridade?: string;
  calor?: boolean;
  gmd?: number;
  metaGmd?: number;
}

export interface DietAdjustmentRecommendation {
  diagnostico: string;
  causaProvavel: string;
  estrategia: string;
  dietaSugerida: DietItem[];
  impactoEstimado: string;
  recomendacoesManejo?: string[];
  motivoAjuste?: {
    eccAbaixoDe2_5: boolean;
    producaoAbaixoDoEsperado: boolean;
  };
}

export async function analyzeECC(base64Image: string): Promise<ECCAnalysis> {
  const response = await fetch("/api/gemini/analyze-ecc", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ base64Image }),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error || "Erro ao analisar ECC via servidor.");
  }

  return await response.json();
}

export async function generateDiet(animal: Animal, foods: Food[]): Promise<DietItem[]> {
  const response = await fetch("/api/gemini/generate-diet", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ animal, foods }),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error || "Erro ao gerar dieta via servidor.");
  }

  return await response.json();
}

export async function analyzeAndAdjustDiet(
  animal: Animal | AnimalDietProfile,
  foods: Food[],
  currentDiet: DietItem[],
  metaProducao?: number,
  tipo: 'leite' | 'corte' = 'leite'
): Promise<DietAdjustmentRecommendation> {
  const response = await fetch("/api/gemini/analyze-and-adjust-diet", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ animal, foods, currentDiet, metaProducao, tipo }),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error || "Erro ao analisar perfil e sugerir reajuste na dieta com Gemini.");
  }

  return await response.json();
}

export async function suggestECCDietAdjustment(
  animal: Animal,
  foods: Food[],
  currentDiet: DietItem[]
): Promise<ECCDietAdjustmentRecommendation> {
  const res = await analyzeAndAdjustDiet(
    animal,
    foods,
    currentDiet,
    animal.gmd || 1.2,
    animal.tipo === 'corte' ? 'corte' : 'leite'
  );
  return {
    diagnostico: res.diagnostico,
    estrategia: res.estrategia,
    dietaSugerida: res.dietaSugerida,
    ganhoEsperado: res.impactoEstimado
  };
}
