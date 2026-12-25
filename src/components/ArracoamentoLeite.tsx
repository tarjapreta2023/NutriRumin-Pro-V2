import React, { useState, useEffect } from 'react';
import { Animal, Food, DietItem } from '../types';
import { cn } from '../lib/utils';
import { calcDieta } from '../lib/calculations';
import { 
  generateDiet, 
  analyzeAndAdjustDiet, 
  DietAdjustmentRecommendation, 
  AnimalDietProfile 
} from '../services/geminiService';
import { Plus, Zap, RefreshCw, Trash2, Search, BookOpen, Printer, Share2, Sparkles, AlertTriangle, AlertCircle, CheckCircle2, TrendingUp, HelpCircle, Activity } from 'lucide-react';
import { buscarAlimentoPorGoogle } from '../services/googleSearch';
import { REFERENCE_INGREDIENTS } from '../data/referenceIngredients';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, onSnapshot, doc, setDoc, deleteDoc, getDocs } from 'firebase/firestore';

interface ArracoamentoLeiteProps {
  rebanho: Animal[];
  foods: Food[];
  initialAnimalId: string | null;
  onAddFood: (food: Food) => void;
}

export default function ArracoamentoLeite({ rebanho, foods, initialAnimalId, onAddFood }: ArracoamentoLeiteProps) {
  const [selectedAnimalId, setSelectedAnimalId] = useState(initialAnimalId || '');
  const [peso, setPeso] = useState(550);
  const [prod, setProd] = useState(25);
  const [metaProd, setMetaProd] = useState(28);
  const [ecc, setEcc] = useState(3.0);
  const [gord, setGord] = useState(3.7);
  const [fase, setFase] = useState('media');
  const [ativ, setAtiv] = useState(1);
  const [calor, setCalor] = useState(false);
  const [paridade, setParidade] = useState('pluripara');
  const [gest, setGest] = useState(0);
  const [dieta, setDieta] = useState<DietItem[]>([
    { id: 'silagem_milho', qty: 20 },
    { id: 'milho_grao', qty: 4 },
    { id: 'farelo_soja', qty: 2 },
    { id: 'calcario', qty: 0.12 },
    { id: 'fosfato', qty: 0.08 },
    { id: 'sal_comum', qty: 0.05 },
    { id: 'nucleo', qty: 0.10 }
  ]);

  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [isRefModalOpen, setIsRefModalOpen] = useState(false);
  const [isNasemTableModalOpen, setIsNasemTableModalOpen] = useState(false);
  const [isGeneratingDiet, setIsGeneratingDiet] = useState(false);
  const [isAdjustmentModalOpen, setIsAdjustmentModalOpen] = useState(false);
  const [isGeneratingAdjustment, setIsGeneratingAdjustment] = useState(false);
  const [adjustmentRecommendation, setAdjustmentRecommendation] = useState<DietAdjustmentRecommendation | null>(null);
  const [adjustmentError, setAdjustmentError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [refSearchQuery, setRefSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (selectedAnimalId) {
      const a = rebanho.find(x => x.id === selectedAnimalId);
      if (a) {
        setPeso(a.peso || 550);
        setProd(a.producao || 22);
        setEcc(a.ecc || 2.75);
        const histVals = (a.producoes || []).map(p => p.val).filter(v => v > 0);
        const histMax = histVals.length > 0 ? Math.max(...histVals) : 0;
        const defaultMeta = histMax > (a.producao || 0) ? histMax : (a.producao ? Math.round(a.producao * 1.25) : 28);
        setMetaProd(defaultMeta);
      }
    }
  }, [selectedAnimalId, rebanho]);

  const isEccBaixo = ecc > 0 && ecc < 2.5;
  const isProdAbaixo = prod > 0 && metaProd > 0 && prod < metaProd;
  const precisaAjuste = isEccBaixo || isProdAbaixo;

  const handleAnalyzeAndAdjustDiet = async () => {
    const animalData = selectedAnimalId ? rebanho.find(a => a.id === selectedAnimalId) : null;
    const profileToAnalyze: AnimalDietProfile = {
      id: animalData?.id || 'manual',
      brinco: animalData?.brinco || 'Lote/Manual',
      nome: animalData?.nome || 'Vaca em Lactação',
      tipo: 'leite',
      raca: animalData?.raca || 'Holandês / Cruzamento Leiteiro',
      peso: peso,
      ecc: ecc,
      producao: prod,
      metaProducao: metaProd,
      status: animalData?.status || 'lactando',
      fase: fase,
      paridade: paridade,
      gest: gest,
      calor: calor,
      del: fase === 'inicial' ? 45 : fase === 'pico' ? 80 : 180
    };

    setIsGeneratingAdjustment(true);
    setAdjustmentError(null);
    try {
      const rec = await analyzeAndAdjustDiet(profileToAnalyze, foods, dieta, metaProd, 'leite');
      setAdjustmentRecommendation(rec);
      setIsAdjustmentModalOpen(true);
    } catch (e: any) {
      console.error(e);
      setAdjustmentError(e.message || 'Erro ao analisar perfil e sugerir reajuste de dieta com Gemini.');
    } finally {
      setIsGeneratingAdjustment(false);
    }
  };

  const filteredRefIngredients = REFERENCE_INGREDIENTS.filter(ref => 
    ref.nome.toLowerCase().includes(refSearchQuery.toLowerCase())
  );

  const addRefFood = (food: Food) => {
    if (!foods.find(f => f.id === food.id)) {
      onAddFood(food);
      setDieta([...dieta, { id: food.id, qty: 5 }]);
      setIsRefModalOpen(false);
    } else {
      setDieta([...dieta, { id: food.id, qty: 5 }]);
      setIsRefModalOpen(false);
    }
  };

  const FCM = prod * (0.4324 + 0.016 * gord);
  const ENm = 0.080 * Math.pow(peso, 0.75);
  const ENmAtiv = ENm * [0, 0.10, 0.20, 0.35][ativ];
  const ENl_prod = FCM * 0.74;
  const ENl_gest = gest > 28 ? 0.0806 * Math.exp(0.0498 * gest) : 0;
  const fatPar = paridade === 'primipara' ? 1.20 : 1.0;
  const fCalor = calor ? 0.88 : 1.0;
  const ENl_total = (ENm * fatPar + ENmAtiv + ENl_prod + ENl_gest) * fCalor;

  const MP_mant = 4.1 * Math.pow(peso, 0.75);
  const MP_prod = FCM * 43.75;
  const PB_g = (MP_mant + MP_prod) / 0.67;
  const PDR = PB_g * 0.60;
  const PNDR = PB_g * 0.40;

  let IMS = (0.372 * FCM + 0.0968 * Math.pow(peso, 0.75)) * (1 - Math.exp(-0.192 * (fase === 'inicial' ? 4 : fase === 'pico' ? 10 : 20)));
  if (fase === 'seca') IMS = 0.02 * peso;
  IMS = IMS * fCalor;
  const Ca_g = 1.22 * FCM + 0.0154 * peso;
  const P_g = 0.54 * FCM + 0.0143 * peso;
  const FDN_min = IMS * 0.28;

    const { res, alerts } = calcDieta(dieta, foods, { IMS, EN: ENl_total, PB: PB_g, Ca: Ca_g, P: P_g, FDN_min }, 'leite');

  const [dietName, setDietName] = useState('');
  const [savedDiets, setSavedDiets] = useState<Record<string, DietItem[]>>({});
  const user = auth.currentUser;

  useEffect(() => {
    if (!user) return;
    const dietsRef = collection(db, 'users', user.uid, 'diets');
    const unsubscribe = onSnapshot(dietsRef, (snapshot) => {
      const diets: Record<string, DietItem[]> = {};
      snapshot.docs.forEach(doc => {
        const data = doc.data();
        if (data.type === 'leite') {
          diets[data.name] = data.items;
        }
      });
      setSavedDiets(diets);
    }, (error) => handleFirestoreError(error, OperationType.LIST, `users/${user.uid}/diets`));

    return () => unsubscribe();
  }, [user]);

  const saveDiet = async () => {
    if (!user) return;
    if (!dietName) return alert('Dê um nome à dieta.');
    try {
      const dietId = dietName.replace(/\s+/g, '_').toLowerCase();
      const dietRef = doc(db, 'users', user.uid, 'diets', dietId);
      await setDoc(dietRef, {
        name: dietName,
        items: dieta,
        type: 'leite',
        updatedAt: new Date().toISOString()
      });
      alert('Dieta salva!');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/diets/${dietName}`);
    }
  };

  const loadDiet = (name: string) => {
    if (name && savedDiets[name]) {
      setDieta(savedDiets[name]);
      setDietName(name);
    }
  };

  const handleGenerateAutomaticDiet = async () => {
    if (!selectedAnimalId) return alert('Selecione um animal primeiro.');
    setIsGeneratingDiet(true);
    try {
        const animal = rebanho.find(a => a.id === selectedAnimalId);
        if (!animal) return;
        const suggestedDiet = await generateDiet(animal, foods);
        setDieta(suggestedDiet);
        alert('Dieta gerada pela IA com sucesso!');
    } catch (e) {
        console.error(e);
        alert('Erro ao gerar dieta automática.');
    } finally {
        setIsGeneratingDiet(false);
    }
  };

  const handleSearchGoogle = async () => {
    if (!searchQuery) return;
    setIsSearching(true);
    try {
      const result = await buscarAlimentoPorGoogle(searchQuery);
      if (result) {
        onAddFood(result);
        setDieta([...dieta, { id: result.id, qty: 5 }]);
        setIsSearchModalOpen(false);
      }
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Ocorreu um erro inesperado ao buscar o alimento.');
    }
    setIsSearching(false);
  };

  const handlePrint = () => {
    window.focus();
    setTimeout(() => window.print(), 100);
  };

  const shareWhatsApp = () => {
    const text = `*DIETA LEITE - NUTRI RUMIN PRO*\n` +
      `🐄 *Animal/Lote:* ${selectedAnimalId ? rebanho.find(a => a.id === selectedAnimalId)?.nome || selectedAnimalId : 'Livre'}\n` +
      `📊 *Peso:* ${peso} kg | *Prod:* ${prod} L\n` +
      `📅 *Data:* ${new Date().toLocaleDateString('pt-BR')}\n\n` +
      `🌾 *RESUMO DA DIETA:*\n` +
      dieta.map(item => `• ${foods.find(f => f.id === item.id)?.nome}: ${item.qty} kg`).join('\n') +
      `\n\n🎯 *BALANÇO:* \n` +
      `• ENl: ${res.ENl.toFixed(2)}/${ENl_total.toFixed(2)} Mcal\n` +
      `• PB: ${(res.PB/1000).toFixed(2)}/${(PB_g/1000).toFixed(2)} kg\n` +
      `• IMS: ${res.MS.toFixed(1)}/${IMS.toFixed(1)} kg\n` +
      `\n_Gerado via NutriRumin Pro_`;
    
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-2 duration-350 print-container">
      <div className="hidden print:block mb-8 border-b-2 border-[#2d5a27] pb-4">
        <div className="flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-display text-[#2d5a27]">Relatório de Arraçoamento</h1>
            <p className="text-sm font-mono text-[#666]">Bovinos de Leite · {new Date().toLocaleDateString('pt-BR')}</p>
          </div>
          <div className="text-right">
            <p className="text-xs font-mono text-[#999]">NutriPlan AI v1.0</p>
          </div>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-2 no-print">
        <div className="text-[1.4rem] sm:text-[1.7rem] font-display text-[#2d5a27] font-bold">🥛 Arraçoamento — Bovinos de Leite</div>
        <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 flex-1 sm:flex-initial min-w-[200px]">
              <input 
                type="text" 
                placeholder="Nome da dieta..." 
                className="w-full sm:w-44 px-3 py-2 min-h-[42px] border border-[#d4c9b0] rounded-xl text-sm bg-white font-serif outline-none focus:border-[#2d5a27]" 
                value={dietName} 
                onChange={(e) => setDietName(e.target.value)} 
              />
              <button 
                onClick={saveDiet} 
                className="bg-[#2d5a27] hover:bg-[#1a3a0f] text-white px-3.5 py-2 min-h-[42px] rounded-xl font-mono text-xs font-bold active:scale-95 transition-all shadow-xs cursor-pointer shrink-0"
              >
                Salvar
              </button>
            </div>
            <select 
              className="flex-1 sm:flex-initial min-h-[42px] px-3 py-2 border border-[#d4c9b0] rounded-xl text-sm bg-white font-serif outline-none focus:border-[#2d5a27] cursor-pointer" 
              onChange={(e) => loadDiet(e.target.value)}
            >
                <option value="">Carregar Dieta</option>
                {Object.keys(savedDiets).map(d => <option key={d} value={d}>{d}</option>)}
            </select>
            <div className="flex gap-2 w-full sm:w-auto">
              <button 
                onClick={handlePrint}
                className="flex-1 sm:flex-initial min-h-[42px] bg-white border-2 border-[#2d5a27] text-[#2d5a27] px-3.5 py-2 rounded-xl font-mono text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#2d5a27] hover:text-white active:scale-95 transition-all shadow-xs cursor-pointer"
              >
                <Printer size={15} /> Imprimir
              </button>
              <button 
                onClick={shareWhatsApp}
                className="flex-1 sm:flex-initial min-h-[42px] bg-[#25D366] text-white px-3.5 py-2 rounded-xl font-mono text-xs font-bold flex items-center justify-center gap-1.5 hover:brightness-110 active:scale-95 transition-all shadow-xs cursor-pointer"
              >
                <Share2 size={15} /> WhatsApp
              </button>
            </div>
        </div>
      </div>
      <div className="font-mono text-[0.75rem] text-[#999] mb-6.5 no-print uppercase">NRC/NASEM 2021 · FCM · PDR/PNDR · Sistema Cornell</div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 print-grid">
        <div className="space-y-5">
          <div className="bg-[#faf8f3] border border-[#d4c9b0] rounded-[14px] p-6.5 shadow-sm print-card">
            <div className="font-display text-[1.1rem] text-[#2d5a27] mb-4">Animal / Lote</div>
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block font-mono text-[0.72rem] font-bold text-[#8b6347] uppercase tracking-wider mb-1">Vincular Animal</label>
                <select 
                  className="w-full px-3 py-2 bg-white border-1.5 border-[#d4c9b0] rounded-lg font-serif text-[0.88rem]"
                  value={selectedAnimalId}
                  onChange={(e) => setSelectedAnimalId(e.target.value)}
                >
                  <option value="">Formulação livre</option>
                  {rebanho.filter(a => a.tipo === 'leite').map(a => <option key={a.id} value={a.id}>{a.brinco} - {a.nome}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-mono text-[0.72rem] font-bold text-[#8b6347] uppercase tracking-wider mb-1">Raça</label>
                <select className="w-full px-3 py-2 bg-white border-1.5 border-[#d4c9b0] rounded-lg font-serif text-[0.88rem]">
                  <option value="holandes">Holandês (HF)</option>
                  <option value="jersey">Jersey</option>
                  <option value="girolando">Girolando</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
              <div>
                <label className="block font-mono text-[0.72rem] font-bold text-[#8b6347] uppercase tracking-wider mb-1">Peso (kg)</label>
                <input type="number" value={peso} onChange={(e) => setPeso(parseFloat(e.target.value) || 0)} className="w-full px-3 py-2 bg-white border-1.5 border-[#d4c9b0] rounded-lg font-serif text-[0.88rem]" />
              </div>
              <div>
                <label className="block font-mono text-[0.72rem] font-bold text-[#8b6347] uppercase tracking-wider mb-1">Produção (L/d)</label>
                <input type="number" value={prod} onChange={(e) => setProd(parseFloat(e.target.value) || 0)} className="w-full px-3 py-2 bg-white border-1.5 border-[#d4c9b0] rounded-lg font-serif text-[0.88rem]" />
              </div>
              <div>
                <label className="block font-mono text-[0.72rem] font-bold text-[#8b6347] uppercase tracking-wider mb-1">Meta Produção (L/d)</label>
                <input type="number" value={metaProd} onChange={(e) => setMetaProd(parseFloat(e.target.value) || 0)} className="w-full px-3 py-2 bg-white border-1.5 border-[#d4c9b0] rounded-lg font-serif text-[0.88rem]" />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-mono text-[0.72rem] font-bold text-[#8b6347] uppercase tracking-wider">ECC (1 a 5)</label>
                  {isEccBaixo && (
                    <span className="text-[10px] font-bold px-1.5 py-0.2 bg-red-100 text-red-700 rounded">
                      &lt; 2.5
                    </span>
                  )}
                </div>
                <input 
                  type="number" 
                  step="0.25" 
                  min="1" 
                  max="5" 
                  value={ecc} 
                  onChange={(e) => setEcc(parseFloat(e.target.value) || 0)} 
                  className={cn(
                    "w-full px-3 py-2 bg-white border-1.5 rounded-lg font-serif text-[0.88rem]",
                    isEccBaixo ? "border-red-400 bg-red-50/40 text-red-900 font-bold" : "border-[#d4c9b0]"
                  )} 
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4">
              <div>
                <label className="block font-mono text-[0.72rem] font-bold text-[#8b6347] uppercase tracking-wider mb-1">Gordura (%)</label>
                <input type="number" step="0.1" value={gord} onChange={(e) => setGord(parseFloat(e.target.value) || 0)} className="w-full px-3 py-2 bg-white border-1.5 border-[#d4c9b0] rounded-lg font-serif text-[0.88rem]" />
              </div>
              <div className="flex items-center pt-5 gap-2">
                <input type="checkbox" checked={calor} onChange={(e) => setCalor(e.target.checked)} id="calor-chk" className="w-4 h-4 accent-[#4a8c42]" />
                <label htmlFor="calor-chk" className="text-[0.82rem] text-[#5c3d2e] cursor-pointer">Estresse calórico (ITU &gt; 72)</label>
              </div>
            </div>

            {precisaAjuste && (
              <div className="p-4 bg-amber-50/90 border-2 border-amber-500 rounded-xl text-amber-950 shadow-sm animate-in fade-in transition-all">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 font-bold font-mono text-xs uppercase tracking-wide text-amber-900">
                    <AlertTriangle className="text-amber-600 shrink-0" size={18} />
                    <span>
                      {isEccBaixo && isProdAbaixo 
                        ? `Alerta Duplo: ECC Crítico (${ecc}) & Produção Abaixo da Meta (${prod}L vs ${metaProd}L)`
                        : isEccBaixo 
                        ? `Alerta Nutricional: ECC Crítico (${ecc} < 2.5)`
                        : `Alerta Produtivo: Produção Abaixo da Meta (${prod}L vs ${metaProd}L)`}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full font-bold bg-amber-200 text-amber-900 shrink-0">
                    IA Pronta
                  </span>
                </div>
                <p className="text-xs font-serif text-amber-900 leading-relaxed mb-3">
                  {selectedAnimalId && rebanho.find(a => a.id === selectedAnimalId) ? (
                    <span>Animal <strong>#{rebanho.find(a => a.id === selectedAnimalId)?.brinco} ({rebanho.find(a => a.id === selectedAnimalId)?.nome || 'Sem nome'})</strong>: </span>
                  ) : null}
                  {isEccBaixo && isProdAbaixo ? (
                    `O animal está com déficit de ECC (${ecc} < 2.5) e produção defasada em ${(metaProd - prod).toFixed(1)} L/dia em relação à meta. A IA do Gemini pode analisar o perfil zootécnico e rebalancear energia líquida e proteína metabolizável.`
                  ) : isEccBaixo ? (
                    `O ECC de ${ecc} indica esgotamento acentuado de reservas corporais e risco de distúrbios reprodutivos/metabólicos. O Gemini sugerirá reajuste na dieta para recuperar condição com segurança ruminal.`
                  ) : (
                    `A produção de ${prod} L/dia está defasada em relação à meta de ${metaProd} L/dia. O Gemini pode diagnosticar o limitante nutricional (proteína ou energia) e recalibrar o arraçoamento.`
                  )}
                </p>
                <button
                  type="button"
                  onClick={handleAnalyzeAndAdjustDiet}
                  disabled={isGeneratingAdjustment}
                  className="w-full bg-[#2d5a27] hover:bg-[#1a3a0f] text-white font-mono text-xs font-bold py-2.5 px-4 rounded-lg flex items-center justify-center gap-2 transition-all shadow-md disabled:opacity-50"
                >
                  {isGeneratingAdjustment ? (
                    <>
                      <RefreshCw className="animate-spin" size={15} />
                      Analisando Perfil do Animal com Gemini IA...
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} className="text-amber-300" />
                      Analisar Perfil e Sugerir Ajustes na Dieta (Gemini IA)
                    </>
                  )}
                </button>

                {adjustmentError && (
                  <div className="mt-3 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-start gap-2 animate-in fade-in">
                    <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-semibold">{adjustmentError}</p>
                      <p className="text-[11px] text-rose-600">
                        Dica: Se a chave tiver sido invalidada ou bloqueada por vazamento, gere uma nova chave de API no AI Studio e atualize nas Configurações (Secrets) do projeto.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="bg-[#faf8f3] border border-[#d4c9b0] rounded-[14px] p-6.5 shadow-sm print-card">
            <div className="font-display text-[1.1rem] text-[#2d5a27] mb-4">🌾 Dieta — Ingredientes</div>
            <div className="space-y-2 mb-4">
              {dieta.map((item, i) => {
                const a = foods.find(f => f.id === item.id);
                if (!a) return null;
                return (
                  <div key={i} className="flex items-center gap-3 p-2.5 bg-white border-1.5 border-[#d4c9b0] rounded-lg hover:border-[#4a8c42] transition-all">
                    <span className="text-xl">{a.icon}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <div className="font-bold text-[0.83rem] truncate">{a.nome}</div>
                        {a.isGoogle && (
                          <span 
                            className="bg-[#4285F4] text-white text-[0.5rem] font-bold px-1 rounded-sm flex items-center justify-center h-3.5 min-w-[14px] shadow-sm shrink-0" 
                            title="Adicionado via Google Search AI"
                          >
                            G
                          </span>
                        )}
                        {a.isReference && (
                          <span 
                            className="bg-[#c8a84b] text-[#1a3a0f] text-[0.5rem] font-bold px-1 rounded-sm flex items-center justify-center h-3.5 min-w-[14px] shadow-sm shrink-0" 
                            title="Dados de Referência (NRC/BR-Corte)"
                          >
                            R
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[0.66rem] text-[#aaa]">PB:{a.PB}% · ENl:{a.ENl.toFixed(2)} · MS:{a.MS}%</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <input 
                        type="number" 
                        value={item.qty} 
                        onChange={(e) => {
                          const newDieta = [...dieta];
                          newDieta[i].qty = parseFloat(e.target.value) || 0;
                          setDieta(newDieta);
                        }}
                        className="w-16 text-right font-mono text-[0.88rem] border-b border-[#d4c9b0] outline-none focus:border-[#4a8c42]"
                      />
                      <span className="font-mono text-[0.68rem] text-[#aaa]">kg/d</span>
                      <button onClick={() => setDieta(dieta.filter((_, idx) => idx !== i))} className="text-[#c0392b] hover:bg-[#c0392b]/10 p-1 rounded">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex gap-2.5 flex-wrap no-print">
              <button onClick={() => setIsSearchModalOpen(true)} className="bg-transparent border-2 border-[#2d5a27] text-[#2d5a27] px-4 py-2 rounded-lg font-mono text-[0.75rem] font-bold flex items-center gap-1.5 hover:bg-[#2d5a27] hover:text-white transition-all">
                <Plus size={14} /> Alimento
              </button>
              <button onClick={() => setIsRefModalOpen(true)} className="bg-transparent border-2 border-[#c8a84b] text-[#c8a84b] px-4 py-2 rounded-lg font-mono text-[0.75rem] font-bold flex items-center gap-1.5 hover:bg-[#c8a84b] hover:text-white transition-all">
                <BookOpen size={14} /> Tabelas NASEM
              </button>
              <button onClick={() => setIsNasemTableModalOpen(true)} className="bg-transparent border-2 border-[#2d5a27] text-[#2d5a27] px-4 py-2 rounded-lg font-mono text-[0.75rem] font-bold flex items-center gap-1.5 hover:bg-[#2d5a27] hover:text-white transition-all">
                <BookOpen size={14} /> Exigências NASEM 2021
              </button>
              <button
                onClick={handleGenerateAutomaticDiet}
                disabled={isGeneratingDiet}
                className="bg-[#c8a84b] text-[#1a3a0f] px-4 py-2 rounded-lg font-mono text-[0.75rem] font-bold flex items-center gap-1.5 hover:bg-[#e2c96e] transition-all disabled:opacity-50"
              >
                {isGeneratingDiet ? <RefreshCw className="animate-spin" size={14} /> : <Zap size={14} />} 
                Dieta Automática
              </button>
              <button
                onClick={handleAnalyzeAndAdjustDiet}
                disabled={isGeneratingAdjustment}
                className={cn(
                  "px-4 py-2 rounded-lg font-mono text-[0.75rem] font-bold flex items-center gap-1.5 transition-all disabled:opacity-50 shadow-sm",
                  precisaAjuste 
                    ? "bg-amber-600 hover:bg-amber-700 text-white animate-pulse"
                    : "bg-transparent border-2 border-amber-600 text-amber-700 hover:bg-amber-600 hover:text-white"
                )}
                title="Analisar perfil e reajustar dieta com Gemini (ECC < 2.5 ou produção abaixo da meta)"
              >
                {isGeneratingAdjustment ? <RefreshCw className="animate-spin" size={14} /> : <Sparkles size={14} />} 
                {precisaAjuste ? 'Reajuste IA (Alerta Ativo)' : 'Reajuste Dieta IA'}
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <div className="bg-[#faf8f3] border border-[#d4c9b0] rounded-[14px] p-6.5 shadow-sm print-card">
            <div className="font-display text-[1.1rem] text-[#2d5a27] mb-4">Exigências Nutricionais</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
              <StatCard val={ENl_total.toFixed(2)} lbl="ENl Exigida" unit="Mcal/d" />
              <StatCard val={IMS.toFixed(1)} lbl="IMS Estim." unit="kg/d" variant="info" />
              <StatCard val={(PB_g/1000).toFixed(2)} lbl="PB Exigida" unit="kg/d" />
              <StatCard val={FCM.toFixed(1)} lbl="FCM 3,5%" unit="L/d" variant="gold" />
            </div>
            <div className="space-y-3">
              <ProgressBar lbl="ENl" val={res.ENl} min={ENl_total * 0.97} max={ENl_total * 1.05} unit="Mcal" />
              <ProgressBar lbl="IMS fornecida" val={res.MS} min={IMS * 0.90} max={IMS * 1.10} unit="kg" />
              <ProgressBar lbl="PB" val={res.PB/1000} min={PB_g/1000 * 0.95} max={PB_g/1000 * 1.15} unit="kg" />
              <ProgressBar lbl="FDN" val={res.FDN} min={FDN_min} max={IMS * 0.50} unit="kg" />
            </div>
          </div>

          {alerts.length > 0 && (
            <div className="bg-[#faf8f3] border border-[#d4c9b0] rounded-[14px] p-6.5 shadow-sm print-card">
              <div className="font-display text-[1.1rem] text-[#2d5a27] mb-4">⚠️ Alertas da Dieta</div>
              <div className="space-y-2">
                {alerts.map((a, i) => (
                  <div key={i} className={cn(
                    "p-3 rounded-lg text-[0.84rem] font-mono leading-relaxed border-l-4",
                    a.t === 'r' ? "bg-[#c0392b]/10 border-[#c0392b] text-[#c0392b]" :
                    a.t === 'y' ? "bg-[#b8860b]/10 border-[#b8860b] text-[#b8860b]" :
                    "bg-[#27ae60]/10 border-[#27ae60] text-[#27ae60]"
                  )}>
                    {a.m}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {isNasemTableModalOpen && (
        <div className="fixed inset-0 bg-black/55 z-[1000] flex items-center justify-center p-5 backdrop-blur-sm">
          <div className="bg-[#faf8f3] rounded-2xl p-7 w-full max-w-4xl shadow-2xl relative max-h-[85vh] overflow-hidden flex flex-col">
            <button onClick={() => setIsNasemTableModalOpen(false)} className="absolute top-4 right-4 text-[#999] hover:text-[#c0392b]">✕</button>
            <h3 className="font-display text-[1.3rem] text-[#2d5a27] mb-2 flex items-center gap-2">
              <BookOpen size={24} /> Exigências Nutricionais NASEM 2021
            </h3>
            <p className="text-[0.7rem] text-[#8b6347] mb-4 font-mono uppercase tracking-wider">Valores de referência resumidos para vacas em lactação (550kg PV)</p>
            
            <div className="overflow-auto pr-2 flex-1 border rounded-lg bg-white">
              <table className="w-full text-[0.8rem] font-mono">
                <thead className="bg-[#2d5a27] text-white">
                  <tr>
                    <th className="p-2 text-left">Produção (kg/dia)</th>
                    <th className="p-2 text-right">ENl (Mcal/d)</th>
                    <th className="p-2 text-right">PB (kg/d)</th>
                    <th className="p-2 text-right">IMS (kg/d)</th>
                    <th className="p-2 text-right">Ca (g/d)</th>
                    <th className="p-2 text-right">P (g/d)</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {[20, 25, 30, 35, 40].map(prod => (
                    <tr key={prod} className="hover:bg-gray-50">
                      <td className="p-2">{prod}</td>
                      <td className="p-2 text-right">{(15 + prod * 0.74).toFixed(2)}</td>
                      <td className="p-2 text-right">{(prod * 0.05).toFixed(2)}</td>
                      <td className="p-2 text-right">{(18 + prod * 0.2).toFixed(1)}</td>
                      <td className="p-2 text-right">{(25 + prod * 1.2).toFixed(1)}</td>
                      <td className="p-2 text-right">{(15 + prod * 0.5).toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {isSearchModalOpen && (
        <div className="fixed inset-0 bg-black/60 z-[1000] flex items-center justify-center p-2.5 sm:p-4 md:p-6 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#faf8f3] rounded-2xl p-4 sm:p-6 w-full max-w-md shadow-2xl relative max-h-[94vh] overflow-y-auto border border-[#d4c9b0]/80">
            <div className="flex items-start justify-between gap-3 mb-3">
              <h3 className="font-display text-[1.15rem] sm:text-[1.3rem] text-[#2d5a27] font-bold">Pesquisa de Alimentos via IA</h3>
              <button 
                onClick={() => setIsSearchModalOpen(false)} 
                className="w-10 h-10 -mr-1 flex items-center justify-center rounded-xl text-slate-400 hover:text-[#c0392b] hover:bg-slate-200/60 active:scale-95 transition-all text-xl"
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 mb-4">
              <input 
                type="text" 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ex.: silagem de milho, farelo..." 
                className="w-full sm:flex-1 px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border-1.5 border-[#d4c9b0] rounded-xl font-serif text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none"
              />
              <button 
                onClick={handleSearchGoogle}
                disabled={isSearching}
                className="w-full sm:w-auto min-h-[44px] bg-[#2d5a27] hover:bg-[#1a3a0f] active:scale-95 text-white px-4 py-2.5 rounded-xl font-mono text-xs sm:text-sm font-bold disabled:opacity-50 min-w-[100px] flex items-center justify-center cursor-pointer shadow-sm transition-all"
              >
                {isSearching ? <RefreshCw className="animate-spin" size={16} /> : 'Pesquisar'}
              </button>
            </div>
            <div className="text-[0.7rem] text-[#aaa] font-mono italic leading-relaxed">
              * A inteligência artificial irá extrair índices nutricionais médios baseados em literatura técnica (NASEM/NRC e BR-CORTE).
            </div>
          </div>
        </div>
      )}

      {isRefModalOpen && (
        <div className="fixed inset-0 bg-black/60 z-[1000] flex items-center justify-center p-2.5 sm:p-4 md:p-6 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#faf8f3] rounded-2xl p-4 sm:p-6 w-full max-w-2xl shadow-2xl relative max-h-[94vh] sm:max-h-[85vh] overflow-hidden flex flex-col border border-[#d4c9b0]/80">
            <div className="flex items-start justify-between gap-3 mb-2">
              <div>
                <h3 className="font-display text-[1.15rem] sm:text-[1.3rem] text-[#2d5a27] font-bold flex items-center gap-2">
                  <BookOpen size={22} /> Biblioteca NASEM 2021
                </h3>
                <p className="text-[0.7rem] text-[#8b6347] font-mono uppercase tracking-wider">Tabelas oficiais de exigências e composição de alimentos</p>
              </div>
              <button 
                onClick={() => setIsRefModalOpen(false)} 
                className="w-10 h-10 -mr-1 flex items-center justify-center rounded-xl text-slate-400 hover:text-[#c0392b] hover:bg-slate-200/60 active:scale-95 transition-all text-xl"
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>
            
            <div className="relative mb-3">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#aaa]" size={17} />
              <input 
                type="text" 
                placeholder="Filtrar biblioteca (ex: milho, soja...)" 
                className="w-full pl-10 pr-3.5 py-2.5 min-h-[44px] bg-white border border-[#d4c9b0] rounded-xl font-serif text-[15px] sm:text-[0.85rem] focus:border-[#2d5a27] outline-none"
                value={refSearchQuery}
                onChange={(e) => setRefSearchQuery(e.target.value)}
                autoFocus
              />
            </div>

            <div className="overflow-y-auto pr-1 flex-1">
              <div className="grid grid-cols-1 gap-2.5 sm:gap-3">
                {filteredRefIngredients.map(ref => (
                  <div key={ref.id} className="bg-white border border-[#d4c9b0] p-3.5 sm:p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-[#2d5a27] transition-all group">
                    <div className="flex items-start sm:items-center gap-3">
                      <span className="text-2xl mt-0.5 sm:mt-0">{ref.icon}</span>
                      <div>
                        <div className="font-bold text-[0.92rem] text-slate-900">{ref.nome}</div>
                        <div className="font-mono text-[0.68rem] text-slate-500 mt-0.5">
                          PB: {ref.PB}% · ENl: {ref.ENl} · MS: {ref.MS}% · FDN: {ref.FDN}%
                        </div>
                      </div>
                    </div>
                    <button 
                      onClick={() => addRefFood(ref)}
                      className="w-full sm:w-auto min-h-[40px] bg-[#2d5a27]/10 text-[#2d5a27] px-4 py-2 rounded-xl font-mono text-xs font-bold hover:bg-[#2d5a27] hover:text-white active:scale-95 transition-all shadow-xs flex items-center justify-center cursor-pointer"
                    >
                      Adicionar à Dieta
                    </button>
                  </div>
                ))}
                {filteredRefIngredients.length === 0 && (
                  <div className="text-center py-10 text-[#aaa] font-mono text-sm italic">
                    Nenhum ingrediente encontrado para "{refSearchQuery}"
                  </div>
                )}
              </div>
            </div>
            <div className="mt-3 pt-3 border-t border-[#d4c9b0]/60 text-[0.68rem] text-[#aaa] font-mono italic flex justify-between items-center">
              <span>* Valores baseados no NASEM Dairy 2021.</span>
              <span className="font-bold">{filteredRefIngredients.length} itens</span>
            </div>
          </div>
        </div>
      )}

      {isAdjustmentModalOpen && adjustmentRecommendation && (
        <div className="fixed inset-0 bg-black/60 z-[1000] flex items-center justify-center p-2.5 sm:p-4 md:p-6 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#faf8f3] rounded-2xl p-4 sm:p-6 md:p-7 w-full max-w-2xl shadow-2xl relative max-h-[94vh] sm:max-h-[92vh] overflow-hidden flex flex-col border border-[#d4c9b0]">
            <div className="flex items-start justify-between gap-3 mb-1">
              <div className="flex items-center gap-2.5 text-[#2d5a27] font-display text-lg sm:text-xl font-bold">
                <Sparkles className="text-amber-500 shrink-0" size={22} />
                <span>Análise & Reajuste Nutricional — Gemini IA</span>
              </div>
              <button 
                onClick={() => setIsAdjustmentModalOpen(false)} 
                className="w-10 h-10 -mr-1 flex items-center justify-center rounded-xl text-slate-400 hover:text-[#c0392b] hover:bg-slate-200/60 active:scale-95 transition-all text-xl"
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>
            
            {/* Animal info header bar */}
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap mb-3 mt-1">
              <span className="text-[11px] sm:text-xs font-mono px-2.5 py-1 rounded-lg bg-[#2d5a27]/10 text-[#2d5a27] font-bold">
                {selectedAnimalId && rebanho.find(a => a.id === selectedAnimalId) 
                  ? `Brinco #${rebanho.find(a => a.id === selectedAnimalId)?.brinco} (${rebanho.find(a => a.id === selectedAnimalId)?.nome || 'Sem nome'})`
                  : 'Formulação do Lote'}
              </span>
              <span className={cn(
                "text-[11px] sm:text-xs font-mono px-2.5 py-1 rounded-lg font-bold",
                isEccBaixo ? "bg-red-100 text-red-800 border border-red-200" : "bg-emerald-100 text-emerald-800"
              )}>
                ECC: {ecc} {isEccBaixo ? '(Crítico < 2.5)' : '(Adequado)'}
              </span>
              <span className={cn(
                "text-[11px] sm:text-xs font-mono px-2.5 py-1 rounded-lg font-bold",
                isProdAbaixo ? "bg-amber-100 text-amber-900 border border-amber-200" : "bg-emerald-100 text-emerald-800"
              )}>
                Prod: {prod} L/d (Meta: {metaProd} L/d)
              </span>
              <span className="text-[11px] sm:text-xs font-mono px-2.5 py-1 rounded-lg bg-[#8b6347]/10 text-[#8b6347] font-bold">
                Peso: {peso} kg
              </span>
            </div>

            <div className="overflow-y-auto pr-1 space-y-3.5 flex-1">
              <div className="bg-white border-l-4 border-amber-500 p-3.5 sm:p-4 rounded-r-xl border border-[#d4c9b0] shadow-xs">
                <h4 className="font-bold text-xs sm:text-sm text-[#1a3a0f] flex items-center gap-2 mb-1">
                  🩺 Diagnóstico Zootécnico
                </h4>
                <p className="text-xs font-serif text-[#333] leading-relaxed">
                  {adjustmentRecommendation.diagnostico}
                </p>
              </div>

              {adjustmentRecommendation.causaProvavel && (
                <div className="bg-white border-l-4 border-red-500 p-3.5 sm:p-4 rounded-r-xl border border-[#d4c9b0] shadow-xs">
                  <h4 className="font-bold text-xs sm:text-sm text-[#1a3a0f] flex items-center gap-2 mb-1">
                    🔍 Causa Nutricional Identificada
                  </h4>
                  <p className="text-xs font-serif text-[#333] leading-relaxed">
                    {adjustmentRecommendation.causaProvavel}
                  </p>
                </div>
              )}

              <div className="bg-white border-l-4 border-[#2d5a27] p-3.5 sm:p-4 rounded-r-xl border border-[#d4c9b0] shadow-xs">
                <h4 className="font-bold text-xs sm:text-sm text-[#1a3a0f] flex items-center gap-2 mb-1">
                  🎯 Estratégia de Ajuste Proposta
                </h4>
                <p className="text-xs font-serif text-[#333] leading-relaxed">
                  {adjustmentRecommendation.estrategia}
                </p>
              </div>

              <div className="bg-amber-50 border border-amber-200 p-3.5 rounded-xl flex items-center gap-3 shadow-xs">
                <span className="text-2xl">📈</span>
                <div>
                  <div className="font-bold text-xs text-amber-900 font-mono uppercase">Impacto Estimado / Previsão de Ganho</div>
                  <div className="text-xs text-amber-800 font-serif mt-0.5">{adjustmentRecommendation.impactoEstimado}</div>
                </div>
              </div>

              <div className="bg-white border border-[#d4c9b0] p-3.5 sm:p-4 rounded-xl shadow-xs">
                <h4 className="font-bold text-xs sm:text-sm text-[#2d5a27] mb-2.5 flex items-center justify-between">
                  <span className="flex items-center gap-2">🌾 Nova Dieta Sugerida (kg MN/dia)</span>
                  <span className="text-[10px] font-mono text-[#888] font-normal">Comparado à Atual</span>
                </h4>
                <div className="space-y-2">
                  {adjustmentRecommendation.dietaSugerida.map((item, idx) => {
                    const food = foods.find(f => f.id === item.id);
                    const currentItem = dieta.find(d => d.id === item.id);
                    const currentQty = currentItem ? currentItem.qty : 0;
                    const diff = item.qty - currentQty;
                    return (
                      <div key={idx} className="flex items-center justify-between p-2.5 bg-[#faf8f3] rounded-lg border border-[#e5dec9]">
                        <div className="flex items-center gap-2.5">
                          <span className="text-lg">{food?.icon || '🌾'}</span>
                          <div>
                            <div className="font-bold text-xs text-[#1a3a0f]">{food?.nome || item.id}</div>
                            <div className="text-[0.68rem] font-mono text-[#8b6347]">
                              {food?.cat || 'ingrediente'} · PB: {food?.PB}% · MS: {food?.MS}%
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-mono font-bold text-sm text-[#2d5a27]">
                            {item.qty} <span className="text-xs text-[#888] font-normal">kg/dia</span>
                          </div>
                          {currentItem ? (
                            <div className={cn("font-mono text-[10px]", diff > 0 ? "text-emerald-700" : diff < 0 ? "text-red-600" : "text-gray-500")}>
                              {diff > 0 ? `+${diff.toFixed(1)} kg` : diff < 0 ? `${diff.toFixed(1)} kg` : 'inalterado'}
                            </div>
                          ) : (
                            <div className="font-mono text-[10px] text-blue-700 font-bold">
                              novo item
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {adjustmentRecommendation.recomendacoesManejo && adjustmentRecommendation.recomendacoesManejo.length > 0 && (
                <div className="bg-white border border-[#d4c9b0] p-3.5 sm:p-4 rounded-xl shadow-xs">
                  <h4 className="font-bold text-xs sm:text-sm text-[#8b6347] mb-2 flex items-center gap-2">
                    📋 Recomendações de Manejo no Cocho
                  </h4>
                  <ul className="space-y-1.5 list-disc list-inside text-xs font-serif text-[#444]">
                    {adjustmentRecommendation.recomendacoesManejo.map((rec, i) => (
                      <li key={i} className="leading-relaxed">{rec}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-[#d4c9b0]/60 flex flex-col-reverse sm:flex-row gap-2.5 sm:gap-3">
              <button
                onClick={() => setIsAdjustmentModalOpen(false)}
                className="w-full sm:flex-1 min-h-[46px] px-4 py-2.5 bg-white border-2 border-[#d4c9b0] text-[#8b6347] rounded-xl font-mono text-xs sm:text-sm font-bold hover:bg-[#d4c9b0]/20 active:scale-95 transition-all flex items-center justify-center cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  // Apply new diet items
                  setDieta(adjustmentRecommendation.dietaSugerida);
                  setIsAdjustmentModalOpen(false);
                  alert('✅ Dieta reajustada com sucesso! A formulação e balanços foram atualizados com as recomendações do Gemini.');
                }}
                className="w-full sm:flex-[2] min-h-[46px] px-5 py-2.5 bg-[#2d5a27] hover:bg-[#1a3a0f] text-white rounded-xl font-mono text-xs sm:text-sm font-bold flex items-center justify-center gap-2 active:scale-95 transition-all shadow-md cursor-pointer"
              >
                <CheckCircle2 size={16} />
                Aplicar Nova Dieta na Formulação
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ val, lbl, unit, variant }: { val: any, lbl: string, unit?: string, variant?: string }) {
  const colors: any = {
    info: 'before:bg-[#1a5276] text-[#1a5276]',
    gold: 'before:bg-[#c8a84b] text-[#c8a84b]',
    default: 'before:bg-[#4a8c42] text-[#2d5a27]'
  };
  return (
    <div className={cn(
      "bg-white border border-[#d4c9b0] rounded-lg p-3 text-center relative overflow-hidden before:content-[''] before:absolute before:top-0 before:left-0 before:right-0 before:h-1",
      colors[variant || 'default']
    )}>
      <div className="font-mono text-[1.2rem] font-bold leading-none">{val}</div>
      <div className="text-[0.6rem] text-[#999] uppercase tracking-wider mt-1 font-mono">{lbl}</div>
      {unit && <div className="text-[0.55rem] text-[#bbb] font-mono">{unit}</div>}
    </div>
  );
}

function ProgressBar({ lbl, val, min, max, unit }: { lbl: string, val: number, min: number, max: number, unit: string }) {
  const prc = Math.min(100, (val / max) * 100);
  const metPrc = (val / ((min + max) / 2)) * 100;
  const isOk = val >= min && val <= max;
  const isLow = val < min;
  return (
    <div className="space-y-1">
      <div className="flex justify-between font-mono text-[0.73rem] text-[#777]">
        <span>{lbl}: {val.toFixed(2)} {unit} ({metPrc.toFixed(0)}%)</span>
        <span>{isOk ? '✅' : isLow ? '⬇️' : '⬆️'} ({min.toFixed(1)}–{max.toFixed(1)})</span>
      </div>
      <div className="h-2 bg-[#e8d5c0] rounded-full overflow-hidden">
        <div 
          className={cn("h-full transition-all duration-500", isOk ? "bg-[#4a8c42]" : isLow ? "bg-[#c0392b]" : "bg-[#b8860b]")}
          style={{ width: `${prc}%` }}
        />
      </div>
    </div>
  );
}
