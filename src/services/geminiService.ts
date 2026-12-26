import { Animal, Food, DietItem } from '../types';
import { postApiJson } from './apiClient';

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
  return postApiJson("/api/gemini/analyze-ecc", { base64Image }, "Erro ao analisar ECC via servidor.");
}

export async function generateDiet(animal: Animal, foods: Food[]): Promise<DietItem[]> {
  return postApiJson("/api/gemini/generate-diet", { animal, foods }, "Erro ao gerar dieta via servidor.");
}

export async function analyzeAndAdjustDiet(
  animal: Animal | AnimalDietProfile,
  foods: Food[],
  currentDiet: DietItem[],
  metaProducao?: number,
  tipo: 'leite' | 'corte' = 'leite'
): Promise<DietAdjustmentRecommendation> {
  return postApiJson(
    "/api/gemini/analyze-and-adjust-diet",
    { animal, foods, currentDiet, metaProducao, tipo },
    "Erro ao analisar perfil e sugerir reajuste na dieta com Gemini."
  );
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
