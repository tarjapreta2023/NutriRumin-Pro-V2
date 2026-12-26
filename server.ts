import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: "15mb" }));

  // CORS: o APK (Capacitor) chama a API de outra origem.
  const ORIGENS_OK = new Set(["capacitor://localhost", "http://localhost", "https://localhost"]);
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && ORIGENS_OK.has(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-NutriRumin-Key");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    }
    if (req.method === "OPTIONS") return res.sendStatus(204);
    next();
  });

  // Trava simples contra abuso da chave Gemini: limite por IP e,
  // se API_SHARED_SECRET estiver definido, exige o cabeçalho do app.
  const hits = new Map<string, { n: number; reset: number }>();
  app.use("/api/gemini", (req, res, next) => {
    const secret = process.env.API_SHARED_SECRET;
    if (secret && req.headers["x-nutrirumin-key"] !== secret) {
      return res.status(401).json({ error: "Acesso não autorizado." });
    }
    const ip = req.ip || "desconhecido";
    const now = Date.now();
    const h = hits.get(ip);
    if (!h || now > h.reset) hits.set(ip, { n: 1, reset: now + 60_000 });
    else if (++h.n > 30) return res.status(429).json({ error: "Muitas chamadas de IA em pouco tempo. Aguarde um minuto." });
    next();
  });

  app.get("/api/health", (_req, res) => res.json({ ok: true, servico: "nutrirumin-api" }));

  const formatGeminiError = (error: any): string => {
    const errorStr = typeof error === 'string' ? error : (error?.message || JSON.stringify(error) || '');
    if (
      errorStr.includes("leaked") || 
      errorStr.includes("PERMISSION_DENIED") || 
      error?.status === "PERMISSION_DENIED" || 
      error?.code === 403 ||
      errorStr.includes("403")
    ) {
      return "Sua chave de API do Gemini foi reportada como revogada/bloqueada (leaked key) pelo Google ou não possui permissão. Por favor, acesse o Google AI Studio (https://aistudio.google.com/), gere uma nova API Key e atualize nas Configurações (Secrets) do AI Studio.";
    }
    if (errorStr.includes("GEMINI_API_KEY") || errorStr.includes("não configurada")) {
      return "Chave GEMINI_API_KEY não configurada no servidor. Por favor, adicione sua chave de API nas Configurações (Secrets) do projeto.";
    }
    return error?.message || "Erro de comunicação com o serviço Gemini AI.";
  };

  const isKeyOrAuthError = (error: any): boolean => {
    const errorStr = typeof error === 'string' ? error : (error?.message || JSON.stringify(error) || '');
    return (
      errorStr.includes("leaked") || 
      errorStr.includes("PERMISSION_DENIED") || 
      error?.status === "PERMISSION_DENIED" || 
      error?.code === 403 ||
      errorStr.includes("403") ||
      errorStr.includes("GEMINI_API_KEY")
    );
  };

  const getAI = () => {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY não configurada no ambiente do servidor.");
    }
    return new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  };

  // Catálogo bromatológico de contingência baseado no NASEM 2021 e BR-Corte 3.0
  const FALLBACK_FOODS_CATALOG: Array<{ keywords: string[]; data: any }> = [
    {
      keywords: ['silagem de milho', 'silagem milho'],
      data: { MS: 34, PB: 7.8, FDN: 42, FDA: 25, EM: 2.45, ENl: 1.55, ENm: 1.58, ENg: 0.98, Ca: 0.24, P: 0.19, cat: 'volumoso', preco: 0.22 }
    },
    {
      keywords: ['silagem de sorgo', 'silagem sorgo'],
      data: { MS: 30, PB: 6.8, FDN: 52, FDA: 31, EM: 2.15, ENl: 1.30, ENm: 1.32, ENg: 0.78, Ca: 0.29, P: 0.19, cat: 'volumoso', preco: 0.18 }
    },
    {
      keywords: ['milho grao', 'milho moido', 'fuba', 'milho'],
      data: { MS: 88, PB: 8.8, FDN: 11, FDA: 3.5, EM: 3.40, ENl: 2.12, ENm: 2.20, ENg: 1.55, Ca: 0.03, P: 0.28, cat: 'conc_ener', preco: 1.85 }
    },
    {
      keywords: ['farelo de soja', 'farelo soja', 'soja'],
      data: { MS: 89, PB: 46.5, FDN: 14, FDA: 8, EM: 3.20, ENl: 2.05, ENm: 2.10, ENg: 1.45, Ca: 0.32, P: 0.65, cat: 'conc_prot', preco: 2.40 }
    },
    {
      keywords: ['farelo de trigo', 'farelo trigo', 'trigo'],
      data: { MS: 88, PB: 16.0, FDN: 38, FDA: 13, EM: 2.72, ENl: 1.65, ENm: 1.62, ENg: 1.08, Ca: 0.13, P: 1.12, cat: 'conc_ener', preco: 1.40 }
    },
    {
      keywords: ['feno de tifton', 'feno tifton', 'tifton'],
      data: { MS: 88, PB: 11.5, FDN: 69, FDA: 36, EM: 2.00, ENl: 1.18, ENm: 1.20, ENg: 0.68, Ca: 0.40, P: 0.22, cat: 'volumoso', preco: 0.90 }
    },
    {
      keywords: ['feno de alfafa', 'feno alfafa', 'alfafa'],
      data: { MS: 90, PB: 20.0, FDN: 42, FDA: 32, EM: 2.15, ENl: 1.32, ENm: 1.38, ENg: 0.82, Ca: 1.40, P: 0.24, cat: 'volumoso', preco: 1.30 }
    },
    {
      keywords: ['polpa citrica', 'polpa de citrus', 'citrus'],
      data: { MS: 88, PB: 7.0, FDN: 24, FDA: 23, EM: 3.00, ENl: 1.82, ENm: 1.78, ENg: 1.20, Ca: 1.60, P: 0.12, cat: 'subproduto', preco: 1.20 }
    },
    {
      keywords: ['casca de soja', 'casquinha de soja'],
      data: { MS: 89, PB: 12.0, FDN: 62, FDA: 46, EM: 2.63, ENl: 1.58, ENm: 1.55, ENg: 1.02, Ca: 0.45, P: 0.18, cat: 'subproduto', preco: 1.05 }
    },
    {
      keywords: ['caroco de algodao', 'caroco algodao', 'algodao'],
      data: { MS: 91, PB: 22.0, FDN: 45, FDA: 33, EM: 3.50, ENl: 2.20, ENm: 2.15, ENg: 1.52, Ca: 0.14, P: 0.60, cat: 'subproduto', preco: 1.80 }
    },
    {
      keywords: ['ureia', 'ureia pecuaria'],
      data: { MS: 99, PB: 281.0, FDN: 0, FDA: 0, EM: 0, ENl: 0, ENm: 0, ENg: 0, Ca: 0, P: 0, cat: 'conc_prot', preco: 3.20 }
    },
    {
      keywords: ['calcario', 'calcario calcitico'],
      data: { MS: 99, PB: 0, FDN: 0, FDA: 0, EM: 0, ENl: 0, ENm: 0, ENg: 0, Ca: 38.0, P: 0, cat: 'mineral', preco: 0.35 }
    },
    {
      keywords: ['fosfato', 'fosfato bicalcico'],
      data: { MS: 99, PB: 0, FDN: 0, FDA: 0, EM: 0, ENl: 0, ENm: 0, ENg: 0, Ca: 22.0, P: 18.5, cat: 'mineral', preco: 2.60 }
    },
    {
      keywords: ['sal mineral', 'sal comum', 'nucleo mineral', 'sal'],
      data: { MS: 99, PB: 0, FDN: 0, FDA: 0, EM: 0, ENl: 0, ENm: 0, ENg: 0, Ca: 10.0, P: 6.0, cat: 'mineral', preco: 1.50 }
    },
    {
      keywords: ['capim', 'pasto', 'braquiaria', 'mombaca', 'marandu'],
      data: { MS: 22, PB: 9.5, FDN: 66, FDA: 38, EM: 2.05, ENl: 1.25, ENm: 1.22, ENg: 0.74, Ca: 0.35, P: 0.20, cat: 'volumoso', preco: 0.05 }
    },
    {
      keywords: ['cana', 'cana de acucar'],
      data: { MS: 28, PB: 2.8, FDN: 50, FDA: 30, EM: 2.20, ENl: 1.35, ENm: 1.30, ENg: 0.80, Ca: 0.15, P: 0.09, cat: 'volumoso', preco: 0.10 }
    }
  ];

  const findFallbackNutrients = (nome: string) => {
    const clean = nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
    for (const item of FALLBACK_FOODS_CATALOG) {
      if (item.keywords.some(k => clean.includes(k) || k.includes(clean))) {
        return item.data;
      }
    }
    // Retorno padrão seguro se nenhuma palavra-chave bater
    return { MS: 50, PB: 12.0, FDN: 40.0, FDA: 24.0, EM: 2.40, ENl: 1.50, ENm: 1.55, ENg: 0.95, Ca: 0.35, P: 0.25, cat: 'volumoso', preco: 0.50 };
  };

  const generateFallbackDietAdjustment = (
    animal: any,
    foods: any[],
    currentDiet: any[],
    metaProducao: any,
    tipo: string = 'leite'
  ) => {
    const eccNum = parseFloat(animal.ecc) || 3.0;
    const prodNum = parseFloat(animal.producao || animal.gmd) || 0;
    const metaNum = parseFloat(metaProducao || animal.metaProducao || animal.metaGmd) || (tipo === 'corte' ? 1.2 : 28);
    const isEccBaixo = eccNum > 0 && eccNum < 2.5;
    const isProdAbaixo = prodNum > 0 && metaNum > 0 && prodNum < metaNum;

    const roughages = (foods || []).filter((f: any) => f.cat === 'volumoso');
    const energyConc = (foods || []).filter((f: any) => f.cat === 'conc_ener');
    const proteinConc = (foods || []).filter((f: any) => f.cat === 'conc_prot');
    const minerals = (foods || []).filter((f: any) => f.cat === 'mineral');

    const mainVolumoso = roughages[0] || (foods && foods[0]);
    const mainEnergia = energyConc[0] || (foods || []).find((f: any) => f.id !== mainVolumoso?.id);
    const mainProteina = proteinConc[0] || (foods || []).find((f: any) => f.id !== mainVolumoso?.id && f.id !== mainEnergia?.id);
    const mainMineral = minerals[0];

    const peso = parseFloat(animal.peso) || 500;
    const suggestedDiet: Array<{ id: string; qty: number }> = [];

    if (mainVolumoso) {
      const volQty = tipo === 'corte' ? Math.round(peso * 0.045) : Math.round(peso * 0.055);
      suggestedDiet.push({ id: mainVolumoso.id, qty: volQty });
    }

    if (mainEnergia) {
      const enerQty = isEccBaixo ? 6.5 : (isProdAbaixo ? 6.0 : 4.5);
      suggestedDiet.push({ id: mainEnergia.id, qty: enerQty });
    }

    if (mainProteina) {
      const protQty = (tipo === 'leite' && prodNum > 20) ? 2.5 : 1.8;
      suggestedDiet.push({ id: mainProteina.id, qty: protQty });
    }

    if (mainMineral) {
      suggestedDiet.push({ id: mainMineral.id, qty: 0.25 });
    }

    const diagnostico = isEccBaixo && isProdAbaixo
      ? `Animal com ECC crítico (${eccNum}) associado a produção deficitária (${prodNum} ${tipo === 'corte' ? 'kg' : 'L'}/dia vs meta ${metaNum}). Quadro clássico de balanço energético negativo acentuado com mobilização excessiva de reservas corporais.`
      : isEccBaixo
      ? `Animal com escore de condição corporal baixo (${eccNum} < 2.5). Demanda imediata de suporte calórico (energia líquida) para restauração do estado corporal sem comprometer a saúde ruminal.`
      : isProdAbaixo
      ? `Desempenho de ${prodNum} ${tipo === 'corte' ? 'kg' : 'L'}/dia abaixo da meta planejada (${metaNum}). Requer otimização da relação volumoso:concentrado e balanceamento proteico-energético.`
      : `Animal em equilíbrio produtivo. Reajuste de manutenção e máxima eficiência zootécnica com insumos da fazenda.`;

    const causaProvavel = isEccBaixo
      ? `Ingestão insuficiente de matéria seca digestível (MSD) e déficit de energia líquida de lactação/ganho, levando à perda de cobertura muscular e de gordura na garupa e costelas.`
      : `Limitação no aporte de nutrientes degradáveis no rúmen ou teor elevado de FDN de baixa digestibilidade na fração volumosa.`;

    const estrategia = isEccBaixo
      ? `Incrementar o aporte de amido e energia líquida por meio de concentrado energético de alta digestibilidade ruminal, associado a volumoso de excelente qualidade para garantir fibra fisicamente efetiva (FDNfe) mínima de 21% da MS.`
      : `Adequação do fornecimento de proteína bruta (PB) e energia líquida (ENl), promovendo sincronismo ruminal e maior síntese de proteína microbiana.`;

    const impactoEstimado = isEccBaixo
      ? `Ganho previsto de +0.3 a +0.5 pontos de ECC em 35 a 45 dias, revertendo a perda de condição corporal e prevenindo distúrbios metabólicos.`
      : `Elevação gradual do desempenho em direção à meta de ${metaNum} ${tipo === 'corte' ? 'kg/dia' : 'L/dia'} em 14 a 21 dias de fornecimento contínuo.`;

    const recomendacoesManejo = [
      "Dividir o fornecimento do concentrado em pelo menos 2 a 3 refeições diárias para evitar quedas bruscas de pH ruminal.",
      "Monitorar a ingestão real no cocho, mantendo sobras entre 3% e 5% da matéria natural ofertada.",
      "Disponibilizar água fresca e limpa à vontade a menos de 50 metros do cocho de alimentação.",
      "Avaliar o escore de fezes (escala 1 a 5) semanalmente para verificar a digestibilidade da dieta."
    ];

    return {
      diagnostico,
      causaProvavel,
      estrategia,
      dietaSugerida: suggestedDiet,
      impactoEstimado,
      recomendacoesManejo,
      motivoAjuste: {
        eccAbaixoDe2_5: isEccBaixo,
        producaoAbaixoDoEsperado: isProdAbaixo
      },
      isFallback: true,
      aviso: "Análise técnica gerada pelo motor zootécnico de contingência (NASEM 2021 / BR-Corte 3.0)."
    };
  };

  const generateFallbackDiet = (animal: any, foods: any[]) => {
    const peso = parseFloat(animal.peso) || 500;
    const roughages = (foods || []).filter((f: any) => f.cat === 'volumoso');
    const energyConc = (foods || []).filter((f: any) => f.cat === 'conc_ener');
    const proteinConc = (foods || []).filter((f: any) => f.cat === 'conc_prot');
    const minerals = (foods || []).filter((f: any) => f.cat === 'mineral');

    const mainVolumoso = roughages[0] || (foods && foods[0]);
    const mainEnergia = energyConc[0] || (foods || []).find((f: any) => f.id !== mainVolumoso?.id);
    const mainProteina = proteinConc[0] || (foods || []).find((f: any) => f.id !== mainVolumoso?.id && f.id !== mainEnergia?.id);
    const mainMineral = minerals[0];

    const diet: Array<{ id: string; qty: number }> = [];
    if (mainVolumoso) diet.push({ id: mainVolumoso.id, qty: Math.round(peso * 0.05) });
    if (mainEnergia) diet.push({ id: mainEnergia.id, qty: 5.0 });
    if (mainProteina) diet.push({ id: mainProteina.id, qty: 2.0 });
    if (mainMineral) diet.push({ id: mainMineral.id, qty: 0.2 });

    return diet;
  };


  // Endpoint para análise de perfil e reajuste inteligente de dieta (ECC < 2.5 ou produção abaixo do esperado)
  app.post("/api/gemini/analyze-and-adjust-diet", async (req, res) => {
    try {
      const { animal, foods, currentDiet, metaProducao, tipo = 'leite' } = req.body;
      if (!animal) {
        return res.status(400).json({ error: "Dados do animal são obrigatórios." });
      }

      const ai = getAI();

      const foodsString = (foods || []).map((f: any) => 
        `${f.nome} (id: "${f.id}", Categoria: ${f.cat || 'geral'}, PB: ${f.PB}%, ENl/EM: ${f.ENl || f.EM || 0} Mcal/kg, MS: ${f.MS}%, FDN: ${f.FDN || 0}%, Preço: R$${f.preco || 0}/kg)`
      ).join('; ');

      const currentDietStr = (currentDiet || []).map((d: any) => {
        const food = (foods || []).find((f: any) => f.id === d.id);
        return `${food?.nome || d.id}: ${d.qty} kg/dia`;
      }).join(', ');

      const eccNum = parseFloat(animal.ecc) || 0;
      const prodNum = parseFloat(animal.producao || animal.gmd) || 0;
      const metaNum = parseFloat(metaProducao || animal.metaProducao || animal.metaGmd) || (tipo === 'corte' ? 1.2 : 28);

      const isEccBaixo = eccNum > 0 && eccNum < 2.5;
      const isProdAbaixo = prodNum > 0 && metaNum > 0 && prodNum < metaNum;

      const prompt = `Você é um doutor em zootecnia e nutricionista de ruminantes sênior (especialista nos sistemas NRC/NASEM 2021, BR-CORTE 3.0 e CNCPS).
Analise detalhadamente o perfil zootécnico do bovino e proponha um reajuste inteligente e balanceado na dieta para corrigir desvios nutricionais.

=== PERFIL ZOOTÉCNICO DO ANIMAL ===
- Identificação: Brinco #${animal.brinco || 'S/N'} (${animal.nome || 'Sem Nome'})
- Tipo de Sistema: ${tipo === 'corte' ? 'Bovino de Corte' : 'Bovino de Leite'}
- Raça: ${animal.raca || 'Bovina'}
- Categoria / Status: ${animal.status || (tipo === 'corte' ? 'Em engorda' : 'Em lactação')}
- Peso Vivo Atual: ${animal.peso || 500} kg
- Escore de Condição Corporal (ECC): ${eccNum > 0 ? eccNum : 'Não avaliado'} (escala 1 a 5)
  ${isEccBaixo ? '🚨 ALERTA CRÍTICO: ECC < 2.5 — Animal em severa perda de reservas corporais e balanço energético deficitário!' : 'ECC dentro da faixa esperada ou estável.'}
- Desempenho Produtivo:
  ${tipo === 'corte' 
    ? `- GMD Atual: ${prodNum} kg/dia | GMD Esperado / Meta: ${metaNum} kg/dia` 
    : `- Produção Atual: ${prodNum} L/dia | Produção Esperada / Meta: ${metaNum} L/dia`}
  ${isProdAbaixo ? `🚨 ALERTA ZOOTÉCNICO: Produção ${prodNum} abaixo da meta de ${metaNum} (déficit produtivo de ${(metaNum - prodNum).toFixed(1)})!` : 'Produção em consonância com a meta.'}
- Parâmetros Reprodutivos e de Manejo:
  - Fase / DEL: ${animal.fase || 'Meio'} ${animal.del ? `(${animal.del} dias em lactação)` : ''}
  - Paridade: ${animal.paridade || 'Multípara'}
  - Estresse Calórico (ITU > 72): ${animal.calor ? 'SIM (Requer ajuste na densidade de nutrientes e tamponamento)' : 'NÃO'}

=== ALIMENTOS E INSUMOS DISPONÍVEIS NA PROPRIEDADE ===
${foodsString}

=== DIETA ATUAL NA FORMULAÇÃO ===
${currentDietStr || 'Sem formulação prévia'}

=== DIRETRIZES DA RECOMENDAÇÃO ===
${isEccBaixo && isProdAbaixo 
  ? 'O animal apresenta simultaneamente ECC CRÍTICO (< 2.5) e PRODUÇÃO ABAIXO DO ESPERADO. Formule um reajuste urgente para fornecer alta densidade energética e proteica (PDR + PNDR) com fibra fisicamente efetiva para proteger o rúmen, reverter o balanço energético negativo e acelerar a recuperação de leite/peso.'
  : isEccBaixo 
  ? 'O animal está com ECC CRÍTICO (< 2.5). Foque em promover ganho de condição corporal seguro, aumentando o aporte energético (ENl/EM) sem induzir acidose ruminal subclínica.'
  : isProdAbaixo 
  ? 'A produção está ABAIXO DO ESPERADO para o potencial do animal. Identifique a limitação nutricional (ex.: falta de proteína degradável, carência de energia líquida ou excesso de FDN indigestível) e reajuste a dieta para atingir a meta produtiva.'
  : 'Analise o perfil e formule uma dieta de alta eficiência zootécnica com os alimentos da propriedade.'}

REGRAS OBRIGATÓRIAS:
1. No campo "dietaSugerida", utilize EXCLUSIVAMENTE os IDs exatos dos alimentos informados na lista de disponíveis.
2. Forneça a quantidade "qty" em kg de matéria natural (MN) por dia.
3. Garanta que o somatório de volumoso e concentrado atenda às exigências de ingestão de matéria seca (IMS).`;

      const response = await ai.models.generateContent({
        model: "gemini-3.8-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              diagnostico: { type: Type.STRING, description: "Diagnóstico zootécnico aprofundado do perfil do animal e desvios identificados." },
              causaProvavel: { type: Type.STRING, description: "Causa metabólica ou nutricional do baixo ECC ou da baixa produção." },
              estrategia: { type: Type.STRING, description: "Estratégia nutricional detalhada adotada na nova dieta." },
              dietaSugerida: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING, description: "ID exato do alimento fornecido." },
                    qty: { type: Type.NUMBER, description: "Quantidade em kg/dia de matéria natural." }
                  },
                  required: ["id", "qty"]
                }
              },
              impactoEstimado: { type: Type.STRING, description: "Previsão técnica de ganho de produção e recuperação do ECC." },
              recomendacoesManejo: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Recomendações práticas para o fornecimento do trato e manejo no cocho."
              }
            },
            required: ["diagnostico", "causaProvavel", "estrategia", "dietaSugerida", "impactoEstimado", "recomendacoesManejo"]
          }
        }
      });

      const text = response.text;
      if (!text) {
        return res.status(500).json({ error: "Sem resposta gerada pela IA." });
      }

      const parsed = JSON.parse(text);
      return res.json({
        ...parsed,
        motivoAjuste: {
          eccAbaixoDe2_5: isEccBaixo,
          producaoAbaixoDoEsperado: isProdAbaixo
        }
      });
    } catch (error: any) {
      if (isKeyOrAuthError(error)) {
        console.warn("[Gemini API - analyze-and-adjust-diet] Chave de API indisponível/revogada. Ativando reajuste zootécnico de contingência.");
      } else {
        console.warn("[Gemini API - analyze-and-adjust-diet] Erro ou aviso na geração:", error?.message || error);
      }
      const fallbackAdjustment = generateFallbackDietAdjustment(req.body?.animal, req.body?.foods, req.body?.currentDiet, req.body?.metaProducao, req.body?.tipo);
      return res.json(fallbackAdjustment);
    }
  });

  // Rota legada para compatibilidade
  app.post("/api/gemini/ecc-diet-adjustment", async (req, res) => {
    try {
      const { animal, foods, currentDiet } = req.body;
      const ai = getAI();

      const foodsString = (foods || []).map((f: any) => 
        `${f.nome} (id: ${f.id}, PB: ${f.PB}%, ENl/EM: ${f.ENl || f.EM || 0} Mcal/kg, MS: ${f.MS}%)`
      ).join('; ');

      const prompt = `Analise o animal com ECC ${animal?.ecc || 2.0} e recomende ajuste na dieta.
Alimentos: ${foodsString}.
Retorne JSON com diagnostico, estrategia, dietaSugerida (array de {id, qty}), ganhoEsperado.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.8-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              diagnostico: { type: Type.STRING },
              estrategia: { type: Type.STRING },
              dietaSugerida: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    qty: { type: Type.NUMBER }
                  },
                  required: ["id", "qty"]
                }
              },
              ganhoEsperado: { type: Type.STRING }
            },
            required: ["diagnostico", "estrategia", "dietaSugerida", "ganhoEsperado"]
          }
        }
      });

      const text = response.text;
      if (!text) return res.status(500).json({ error: "Sem resposta gerada pela IA." });
      return res.json(JSON.parse(text));
    } catch (error: any) {
      if (isKeyOrAuthError(error)) {
        console.warn("[Gemini API - ecc-diet-adjustment] Chave de API indisponível/revogada. Ativando reajuste de contingência.");
      }
      const fallback = generateFallbackDietAdjustment(req.body?.animal, req.body?.foods, req.body?.currentDiet, null, req.body?.animal?.tipo || 'leite');
      return res.json({
        diagnostico: fallback.diagnostico,
        estrategia: fallback.estrategia,
        dietaSugerida: fallback.dietaSugerida,
        ganhoEsperado: fallback.impactoEstimado
      });
    }
  });

  // Endpoint para geração de dieta geral
  app.post("/api/gemini/generate-diet", async (req, res) => {
    try {
      const { animal, foods } = req.body;
      const ai = getAI();

      const foodsString = (foods || []).map((f: any) => `${f.nome} (id: ${f.id}, PB: ${f.PB}%, ENl: ${f.ENl || f.EM || 0}, MS: ${f.MS}%)`).join('; ');
      
      const prompt = `Analise os dados do animal e sugira uma dieta ideal balanceada.
Dados do animal: Peso: ${animal.peso}kg, Produção: ${animal.producao || 0}L, Status: ${animal.status}, ECC: ${animal.ecc}.
Alimentos disponíveis: ${foodsString}.

Retorne um array JSON com objetos contendo 'id' (id exato do alimento) e 'qty' (quantidade em kg em matéria natural).`;

      const response = await ai.models.generateContent({
        model: "gemini-3.8-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                qty: { type: Type.NUMBER }
              },
              required: ["id", "qty"]
            }
          }
        }
      });

      const text = response.text;
      if (!text) return res.status(500).json({ error: "Resposta vazia da IA." });

      const parsed = JSON.parse(text);
      return res.json(parsed);
    } catch (error: any) {
      if (isKeyOrAuthError(error)) {
        console.warn("[Gemini API - generate-diet] Chave de API indisponível/revogada. Ativando formulação de contingência.");
      } else {
        console.warn("[Gemini API - generate-diet] Aviso:", error?.message || error);
      }
      const fallbackDiet = generateFallbackDiet(req.body?.animal, req.body?.foods);
      return res.json(fallbackDiet);
    }
  });

  // Endpoint para busca de alimento e estimativa bromatológica com IA
  app.post("/api/gemini/search-food", async (req, res) => {
    const { nome, snippet } = req.body;
    if (!nome) {
      return res.status(400).json({ error: "Nome do alimento é obrigatório." });
    }

    try {
      const ai = getAI();
      const isInternalKnowledge = !snippet || snippet === 'INTERNAL_KNOWLEDGE';

      const prompt = `Você é um especialista em nutrição animal de precisão. 
Sua tarefa é fornecer valores nutricionais MÉDIOS técnicos (baseados em literatura) para o alimento "${nome}".

${isInternalKnowledge 
  ? "Como não há snippets de busca, utilize seu conhecimento interno baseado nas tabelas NASEM/NRC e BR-CORTE." 
  : `RESULTADOS DE BUSCA (Snippets): \n${snippet}`}

REGRAS:
1. Retorne valores médios realistas para gado de leite ou corte.
2. Priorize padrões das tabelas NASEM 2021 (Dairy) ou NASEM 2016 (Beef).
3. PB (Proteína Bruta), MS (Matéria Seca), FDN e FDA devem ser em % da MS.
4. EM, ENl, ENm, ENg devem ser em Mcal/kg.
5. Ca e P devem ser em % da MS.

FORMATO DE SAÍDA: JSON estrito.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.8-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              PB: { type: Type.NUMBER },
              MS: { type: Type.NUMBER },
              FDN: { type: Type.NUMBER },
              FDA: { type: Type.NUMBER },
              EM: { type: Type.NUMBER },
              ENl: { type: Type.NUMBER },
              ENm: { type: Type.NUMBER },
              ENg: { type: Type.NUMBER },
              Ca: { type: Type.NUMBER },
              P: { type: Type.NUMBER },
            }
          }
        }
      });

      const text = response.text;
      if (!text) return res.status(500).json({ error: "Resposta vazia da IA." });

      const cleaned = text.replace(/```json\s?|```/g, '').trim();
      return res.json(JSON.parse(cleaned));
    } catch (error: any) {
      if (isKeyOrAuthError(error)) {
        console.warn(`[Gemini API - search-food] Chave de API indisponível/revogada ao buscar "${nome}". Ativando tabela bromatológica de contingência.`);
      } else {
        console.warn("[Gemini API - search-food] Aviso:", error?.message || error);
      }
      
      const fallback = findFallbackNutrients(nome);
      if (fallback) {
        return res.json({
          ...fallback,
          isFallback: true,
          aviso: "Valores obtidos da tabela técnica de referência NASEM 2021 / BR-Corte (Modo contingência)."
        });
      }
      return res.status(503).json({ error: formatGeminiError(error) });
    }
  });

  // Endpoint para análise de ECC por imagem
  app.post("/api/gemini/analyze-ecc", async (req, res) => {
    try {
      const { base64Image } = req.body;
      if (!base64Image) {
        return res.status(400).json({ error: "Imagem é obrigatória." });
      }
      const ai = getAI();
      const base64Data = base64Image.split(',')[1] || base64Image;

      const response = await ai.models.generateContent({
        model: "gemini-3.8-flash",
        contents: [
          {
            parts: [
              {
                text: "Analise esta imagem de um bovino e determine o Escore de Condição Corporal (ECC) em uma escala de 1 a 5 (Edmonson et al., 1989). Forneça o valor numérico do ECC, uma classificação curta (ex: Magro, Ideal, Gordo), os pontos anatômicos observados que justificam o escore e uma recomendação nutricional curta.",
              },
              {
                inlineData: {
                  mimeType: "image/jpeg",
                  data: base64Data,
                },
              },
            ],
          },
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              ecc: { type: Type.NUMBER },
              classificacao: { type: Type.STRING },
              pontos: { type: Type.STRING },
              recomendacao: { type: Type.STRING },
            },
            required: ["ecc", "classificacao", "pontos", "recomendacao"],
          },
        },
      });

      const text = response.text;
      if (!text) return res.status(500).json({ error: "Resposta vazia da IA." });

      const parsed = JSON.parse(text);
      return res.json(parsed);
    } catch (error: any) {
      if (isKeyOrAuthError(error)) {
        console.warn("[Gemini API - analyze-ecc] Chave de API indisponível/revogada.");
      } else {
        console.warn("[Gemini API - analyze-ecc] Aviso:", error?.message || error);
      }
      return res.status(403).json({ error: formatGeminiError(error) });
    }
  });

  // Middleware do Vite para desenvolvimento
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server rodando em http://localhost:${PORT}`);
  });
}

startServer();
