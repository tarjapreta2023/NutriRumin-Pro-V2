import React, { useState, useEffect } from 'react';
import { Animal, Food, DietItem } from '../types';
import { cn } from '../lib/utils';
import { calcDieta } from '../lib/calculations';
import { generateDiet, suggestECCDietAdjustment, ECCDietAdjustmentRecommendation } from '../services/geminiService';
import { Plus, Zap, RefreshCw, Trash2, Search, BookOpen, Printer, Share2, Sparkles, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { buscarAlimentoPorGoogle } from '../services/googleSearch';
import { REFERENCE_INGREDIENTS } from '../data/referenceIngredients';

import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, onSnapshot, doc, setDoc } from 'firebase/firestore';

interface ArracoamentoCorteProps {
  rebanho: Animal[];
  foods: Food[];
  onAddFood: (food: Food) => void;
}

export default function ArracoamentoCorte({ rebanho, foods, onAddFood }: ArracoamentoCorteProps) {
  const [dietName, setDietName] = useState('');
  const [savedDiets, setSavedDiets] = useState<Record<string, DietItem[]>>({});
  const user = auth.currentUser;

  const [peso, setPeso] = useState(350);

  useEffect(() => {
    if (!user) return;
    const dietsRef = collection(db, 'users', user.uid, 'diets');
    const unsubscribe = onSnapshot(dietsRef, (snapshot) => {
      const diets: Record<string, DietItem[]> = {};
      snapshot.docs.forEach(doc => {
        const data = doc.data();
        if (data.type === 'corte') {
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
      const dietId = dietName.replace(/\s+/g, '_').toLowerCase() + '_corte';
      const dietRef = doc(db, 'users', user.uid, 'diets', dietId);
      await setDoc(dietRef, {
        name: dietName,
        items: dieta,
        type: 'corte',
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
  const [pesoAbate, setPesoAbate] = useState(520);
  const [gmd, setGmd] = useState(1.2);
  const [raca, setRaca] = useState('nelore');
  const [sexo, setSexo] = useState('macho_int');
  const [sistema, setSistema] = useState('confinamento');
  const [dieta, setDieta] = useState<DietItem[]>([
    { id: 'silagem_milho', qty: 15 },
    { id: 'milho_grao', qty: 3 },
    { id: 'farelo_soja', qty: 1.5 },
    { id: 'calcario', qty: 0.08 },
    { id: 'sal_comum', qty: 0.05 }
  ]);

  const [selectedAnimalId, setSelectedAnimalId] = useState<string>('');
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [isRefModalOpen, setIsRefModalOpen] = useState(false);
  const [isGeneratingDiet, setIsGeneratingDiet] = useState(false);
  const [isEccModalOpen, setIsEccModalOpen] = useState(false);
  const [isGeneratingEccAdjustment, setIsGeneratingEccAdjustment] = useState(false);
  const [eccRecommendation, setEccRecommendation] = useState<ECCDietAdjustmentRecommendation | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [refSearchQuery, setRefSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    if (selectedAnimalId) {
      const a = rebanho.find(x => x.id === selectedAnimalId);
      if (a) {
        setPeso(a.peso || 350);
        if (a.raca) setRaca(a.raca.toLowerCase());
      }
    }
  }, [selectedAnimalId, rebanho]);

  const handleSuggestEccAdjustment = async () => {
    const animalToAnalyze = rebanho.find(a => a.id === selectedAnimalId) || 
      rebanho.find(a => a.ecc > 0 && a.ecc < 2.5) || {
        id: 'temp',
        brinco: '0',
        nome: 'Animal Exemplo ECC Baixo',
        tipo: 'corte',
        raca: raca,
        nasc: '',
        sexo: 'macho',
        peso: peso,
        status: 'engorda',
        ecc: 2.0,
        producao: gmd,
        partos: 0,
        pedigree: '',
        obs: '',
        eventos: [],
        producoes: []
      };

    setIsGeneratingEccAdjustment(true);
    try {
      const rec = await suggestECCDietAdjustment(animalToAnalyze, foods, dieta);
      setEccRecommendation(rec);
      setIsEccModalOpen(true);
    } catch (e: any) {
      console.error(e);
      alert(e.message || 'Erro ao sugerir reajuste de dieta para ECC.');
    } finally {
      setIsGeneratingEccAdjustment(false);
    }
  };

  const handleGenerateAutomaticDiet = async () => {
    setIsGeneratingDiet(true);
    try {
        const tempAnimal: Animal = {
            id: 'temp',
            brinco: '0',
            nome: 'Auto',
            tipo: 'corte',
            raca: raca,
            nasc: '',
            sexo: sexo === 'macho_int' ? 'macho' : (sexo as 'femea' | 'macho' | 'macho_cast'),
            peso: peso,
            status: sistema === 'confinamento' ? 'engorda' : 'recria',
            ecc: 0,
            producao: gmd,
            partos: 0,
            pedigree: '',
            obs: '',
            eventos: [],
            producoes: []
        };
        const suggestedDiet = await generateDiet(tempAnimal, foods);
        setDieta(suggestedDiet);
        alert('Dieta gerada pela IA com sucesso!');
    } catch (e) {
        console.error(e);
        alert('Erro ao gerar dieta automática.');
    } finally {
        setIsGeneratingDiet(false);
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

  const fatRaca: any = { nelore: 0.90, angus: 1.0, cruzado: 0.94, simental: 1.0, brahman: 0.90 };
  const fatSexo: any = { macho_int: 1.15, macho_cast: 1.0, femea: 0.90 };
  const fatENg: any = { nelore: 1.10, angus: 1.0, cruzado: 1.05, simental: 0.97, brahman: 1.08 };

  const ENm = 0.077 * Math.pow(peso, 0.75) * (fatRaca[raca] || 1.0);
  const fatAtiv: any = { confinamento: 0, semi: 0.10, pastagem: 0.25, past_supl: 0.20 };
  const ENmAtiv = ENm * (fatAtiv[sistema] || 0);
  const ENg = 0.0557 * Math.pow(peso, 0.75) * Math.pow(gmd, 1.097) * (fatENg[raca] || 1.0) * (fatSexo[sexo] || 1.0);
  const EN_total = ENm + ENmAtiv + ENg;

  const pctIMS: any = { confinamento: 2.6, semi: 2.3, pastagem: 2.0, past_supl: 2.2 };
  const IMS = peso * (pctIMS[sistema] || 2.5) / 100;
  const MP_mant = 5.7 * Math.pow(peso, 0.75) / 1000;
  const MP_ganho = gmd * 0.190;
  const PB_g = (MP_mant + MP_ganho) / 0.67 * 1000;
  const Ca_g = 0.071 * peso * gmd * 10 + 0.0154 * peso * 0.5;
  const P_g = Ca_g / 1.7;
  const FDN_min = IMS * 0.20;

  const { res, alerts } = calcDieta(dieta, foods, { IMS, EN: EN_total, PB: PB_g, Ca: Ca_g, P: P_g, FDN_min }, 'corte');

  const CA = gmd > 0 ? IMS / gmd : 0;
  const dias = gmd > 0 ? (pesoAbate - peso) / gmd : 0;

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
    const text = `*DIETA CORTE - NUTRI RUMIN PRO*\n` +
      `🥩 *Raça:* ${raca.toUpperCase()} | *Sexo:* ${sexo.toUpperCase()}\n` +
      `📊 *Peso:* ${peso} kg | *GMD:* ${gmd} kg/dia\n` +
      `📅 *Data:* ${new Date().toLocaleDateString('pt-BR')}\n\n` +
      `🌾 *RESUMO DA DIETA:*\n` +
      dieta.map(item => `• ${foods.find(f => f.id === item.id)?.nome}: ${item.qty} kg`).join('\n') +
      `\n\n🎯 *BALANÇO:* \n` +
      `• EN: ${res.ENm.toFixed(2)}/${EN_total.toFixed(2)} Mcal\n` +
      `• PB: ${(res.PB/1000).toFixed(2)}/${(PB_g/1000).toFixed(2)} kg\n` +
      `• IMS: ${res.MS.toFixed(1)}/${IMS.toFixed(1)} kg\n` +
      `🗓️ *Dias p/ abate:* ${dias.toFixed(0)}\n` +
      `\n_Gerado via NutriRumin Pro_`;
    
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-2 duration-350 print-container">
      <div className="hidden print:block mb-8 border-b-2 border-[#2d5a27] pb-4">
        <div className="flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-display text-[#2d5a27]">Relatório de Arraçoamento</h1>
            <p className="text-sm font-mono text-[#666]">Bovinos de Corte · {new Date().toLocaleDateString('pt-BR')}</p>
          </div>
          <div className="text-right">
            <p className="text-xs font-mono text-[#999]">NutriPlan AI v1.0</p>
          </div>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-2 no-print">
        <div className="text-[1.4rem] sm:text-[1.7rem] font-display text-[#2d5a27] font-bold">🥩 Arraçoamento — Bovinos de Corte</div>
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
      <div className="font-mono text-[0.75rem] text-[#999] mb-6.5 no-print uppercase">NASEM Beef 2016 · BR-CORTE 3.0 · CNCPS</div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 print-grid">
        <div className="space-y-5">
          <div className="bg-[#faf8f3] border border-[#d4c9b0] rounded-[14px] p-6.5 shadow-sm print-card">
            <div className="font-display text-[1.1rem] text-[#2d5a27] mb-4">Identificação</div>
            <div className="mb-4">
              <label className="block font-mono text-[0.72rem] font-bold text-[#8b6347] uppercase tracking-wider mb-1">Vincular Animal</label>
              <select 
                className="w-full px-3 py-2 bg-white border-1.5 border-[#d4c9b0] rounded-lg font-serif text-[0.88rem]"
                value={selectedAnimalId}
                onChange={(e) => setSelectedAnimalId(e.target.value)}
              >
                <option value="">Formulação livre</option>
                {rebanho.filter(a => a.tipo === 'corte').map(a => <option key={a.id} value={a.id}>{a.brinco} - {a.nome}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block font-mono text-[0.72rem] font-bold text-[#8b6347] uppercase tracking-wider mb-1">Raça</label>
                <select 
                  className="w-full px-3 py-2 bg-white border-1.5 border-[#d4c9b0] rounded-lg font-serif text-[0.88rem]"
                  value={raca}
                  onChange={(e) => setRaca(e.target.value)}
                >
                  <option value="nelore">Nelore / Zebuíno</option>
                  <option value="angus">Angus / Britânico</option>
                  <option value="cruzado">Cruzado Zebu×Europeu</option>
                </select>
              </div>
              <div>
                <label className="block font-mono text-[0.72rem] font-bold text-[#8b6347] uppercase tracking-wider mb-1">Sexo</label>
                <select 
                  className="w-full px-3 py-2 bg-white border-1.5 border-[#d4c9b0] rounded-lg font-serif text-[0.88rem]"
                  value={sexo}
                  onChange={(e) => setSexo(e.target.value)}
                >
                  <option value="macho_int">Macho Inteiro</option>
                  <option value="macho_cast">Macho Castrado</option>
                  <option value="femea">Fêmea</option>
                </select>
              </div>
            </div>

            {selectedAnimalId && rebanho.find(a => a.id === selectedAnimalId)?.ecc && (rebanho.find(a => a.id === selectedAnimalId)?.ecc || 5) < 2.5 && (
              <div className="p-4 bg-amber-50 border-2 border-amber-500/80 rounded-xl text-amber-900 shadow-sm mt-4">
                <div className="flex items-center gap-2 font-bold font-mono text-xs uppercase tracking-wide text-amber-800">
                  <AlertTriangle className="text-amber-600 shrink-0" size={18} />
                  <span>Alerta Nutricional: ECC Crítico ({rebanho.find(a => a.id === selectedAnimalId)?.ecc})</span>
                </div>
                <p className="text-xs font-serif mt-1.5 text-amber-800 leading-relaxed">
                  O animal <strong>#{rebanho.find(a => a.id === selectedAnimalId)?.brinco} ({rebanho.find(a => a.id === selectedAnimalId)?.nome || 'Sem nome'})</strong> apresenta Escore de Condição Corporal de {rebanho.find(a => a.id === selectedAnimalId)?.ecc} (Abaixo de 2.5). Recomenda-se um ajuste na dieta para ganho de condição corporal.
                </p>
                <button
                  type="button"
                  onClick={handleSuggestEccAdjustment}
                  disabled={isGeneratingEccAdjustment}
                  className="mt-3 w-full bg-amber-600 hover:bg-amber-700 text-white font-mono text-xs font-bold py-2.5 px-4 rounded-lg flex items-center justify-center gap-2 transition-all shadow-md disabled:opacity-50"
                >
                  {isGeneratingEccAdjustment ? (
                    <>
                      <RefreshCw className="animate-spin" size={14} />
                      Gerando Reajuste Gemini IA...
                    </>
                  ) : (
                    <>
                      <Sparkles size={15} />
                      Sugerir Reajuste da Dieta para ECC &lt; 2.5 (IA)
                    </>
                  )}
                </button>
              </div>
            )}
            <div className="grid grid-cols-3 gap-4 mb-4">
              <div>
                <label className="block font-mono text-[0.72rem] font-bold text-[#8b6347] uppercase tracking-wider mb-1">Peso (kg)</label>
                <input type="number" value={peso} onChange={(e) => setPeso(parseFloat(e.target.value))} className="w-full px-3 py-2 bg-white border-1.5 border-[#d4c9b0] rounded-lg font-serif text-[0.88rem]" />
              </div>
              <div>
                <label className="block font-mono text-[0.72rem] font-bold text-[#8b6347] uppercase tracking-wider mb-1">Abate (kg)</label>
                <input type="number" value={pesoAbate} onChange={(e) => setPesoAbate(parseFloat(e.target.value))} className="w-full px-3 py-2 bg-white border-1.5 border-[#d4c9b0] rounded-lg font-serif text-[0.88rem]" />
              </div>
              <div>
                <label className="block font-mono text-[0.72rem] font-bold text-[#8b6347] uppercase tracking-wider mb-1">GMD (kg/d)</label>
                <input type="number" value={gmd} onChange={(e) => setGmd(parseFloat(e.target.value))} step="0.1" className="w-full px-3 py-2 bg-white border-1.5 border-[#d4c9b0] rounded-lg font-serif text-[0.88rem]" />
              </div>
            </div>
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
                      <div className="font-mono text-[0.66rem] text-[#aaa]">PB:{a.PB}% · ENm:{a.ENm.toFixed(2)} · MS:{a.MS}%</div>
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
              <button
                onClick={handleGenerateAutomaticDiet}
                disabled={isGeneratingDiet}
                className="bg-[#c8a84b] text-[#1a3a0f] px-4 py-2 rounded-lg font-mono text-[0.75rem] font-bold flex items-center gap-1.5 hover:bg-[#e2c96e] transition-all disabled:opacity-50"
              >
                {isGeneratingDiet ? <RefreshCw className="animate-spin" size={14} /> : <Zap size={14} />} 
                Dieta Automática
              </button>
              <button
                onClick={handleSuggestEccAdjustment}
                disabled={isGeneratingEccAdjustment}
                className="bg-amber-600 text-white px-4 py-2 rounded-lg font-mono text-[0.75rem] font-bold flex items-center gap-1.5 hover:bg-amber-700 transition-all disabled:opacity-50 shadow-sm"
                title="Sugerir ajustes na dieta para animais com ECC abaixo de 2.5"
              >
                {isGeneratingEccAdjustment ? <RefreshCw className="animate-spin" size={14} /> : <Sparkles size={14} />} 
                Reajuste ECC &lt; 2.5 (IA)
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <div className="bg-[#faf8f3] border border-[#d4c9b0] rounded-[14px] p-6.5 shadow-sm print-card">
            <div className="font-display text-[1.1rem] text-[#2d5a27] mb-4">Exigências & Eficiência</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
              <StatCard val={EN_total.toFixed(2)} lbl="EN Total" unit="Mcal/d" />
              <StatCard val={IMS.toFixed(1)} lbl="IMS Estim." unit="kg/d" variant="info" />
              <StatCard val={(PB_g/1000).toFixed(2)} lbl="PB Exigida" unit="kg/d" />
              <StatCard val={CA.toFixed(2)} lbl="Conv. Alim." unit="kgMS/kgGPV" variant="gold" />
            </div>
            <div className="space-y-3">
              <ProgressBar lbl="EN" val={res.ENm} min={EN_total * 0.97} max={EN_total * 1.05} unit="Mcal" />
              <ProgressBar lbl="IMS fornecida" val={res.MS} min={IMS * 0.90} max={IMS * 1.10} unit="kg" />
              <ProgressBar lbl="PB" val={res.PB/1000} min={PB_g/1000 * 0.95} max={PB_g/1000 * 1.15} unit="kg" />
            </div>
            <div className="mt-6 pt-4 border-t border-[#d4c9b0] text-center">
              <div className="font-mono text-sm text-[#8b6347]">Dias até o abate estimado: <span className="font-bold text-[#2d5a27]">{dias.toFixed(0)} dias</span></div>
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
                  <BookOpen size={22} /> Biblioteca NASEM (Corte)
                </h3>
                <p className="text-[0.7rem] text-[#8b6347] font-mono uppercase tracking-wider">Tabelas oficiais NASEM 2016 e BR-CORTE 3.0</p>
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
                placeholder="Filtrar biblioteca (ex: milho, silagem...)" 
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
                          PB: {ref.PB}% · ENm: {ref.ENm} · MS: {ref.MS}% · FDN: {ref.FDN}%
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
              <span>* Valores baseados nas diretrizes NASEM 2016.</span>
              <span className="font-bold">{filteredRefIngredients.length} itens</span>
            </div>
          </div>
        </div>
      )}

      {isEccModalOpen && eccRecommendation && (
        <div className="fixed inset-0 bg-black/60 z-[1000] flex items-center justify-center p-2.5 sm:p-4 md:p-6 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#faf8f3] rounded-2xl p-4 sm:p-6 md:p-7 w-full max-w-2xl shadow-2xl relative max-h-[94vh] sm:max-h-[90vh] overflow-hidden flex flex-col border border-[#d4c9b0]">
            <div className="flex items-start justify-between gap-3 mb-1">
              <div className="flex items-center gap-2.5 text-[#2d5a27] font-display text-lg sm:text-xl font-bold">
                <Sparkles className="text-amber-600 shrink-0" size={22} />
                <span>Reajuste de Dieta — Gemini AI</span>
              </div>
              <button 
                onClick={() => setIsEccModalOpen(false)} 
                className="w-10 h-10 -mr-1 flex items-center justify-center rounded-xl text-slate-400 hover:text-[#c0392b] hover:bg-slate-200/60 active:scale-95 transition-all text-xl"
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>
            <p className="text-[11px] sm:text-xs font-mono text-[#8b6347] uppercase tracking-wider mb-3">
              Protocolo Zootécnico para Recuperação de ECC &lt; 2.5
            </p>

            <div className="overflow-y-auto pr-1 space-y-3.5 flex-1">
              <div className="bg-white border-l-4 border-amber-500 p-3.5 sm:p-4 rounded-r-xl border border-[#d4c9b0] shadow-xs">
                <h4 className="font-bold text-xs sm:text-sm text-[#1a3a0f] flex items-center gap-2 mb-1">
                  🩺 Diagnóstico Nutricional
                </h4>
                <p className="text-xs font-serif text-[#444] leading-relaxed">
                  {eccRecommendation.diagnostico}
                </p>
              </div>

              <div className="bg-white border-l-4 border-[#2d5a27] p-3.5 sm:p-4 rounded-r-xl border border-[#d4c9b0] shadow-xs">
                <h4 className="font-bold text-xs sm:text-sm text-[#1a3a0f] flex items-center gap-2 mb-1">
                  🎯 Estratégia Recomendada
                </h4>
                <p className="text-xs font-serif text-[#444] leading-relaxed">
                  {eccRecommendation.estrategia}
                </p>
              </div>

              <div className="bg-amber-50 border border-amber-200 p-3.5 rounded-xl flex items-center gap-3 shadow-xs">
                <span className="text-2xl">📈</span>
                <div>
                  <div className="font-bold text-xs text-amber-900 font-mono uppercase">Previsão de Desempenho / Recuperação</div>
                  <div className="text-xs text-amber-800 font-serif mt-0.5">{eccRecommendation.ganhoEsperado}</div>
                </div>
              </div>

              <div className="bg-white border border-[#d4c9b0] p-3.5 sm:p-4 rounded-xl shadow-xs">
                <h4 className="font-bold text-xs sm:text-sm text-[#2d5a27] mb-2.5 flex items-center gap-2">
                  🌾 Dieta Reajustada Sugerida (kg/dia)
                </h4>
                <div className="space-y-2">
                  {eccRecommendation.dietaSugerida.map((item, idx) => {
                    const food = foods.find(f => f.id === item.id);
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
                        <div className="font-mono font-bold text-sm text-[#2d5a27]">
                          {item.qty} <span className="text-xs text-[#888] font-normal">kg/dia</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-[#d4c9b0]/60 flex flex-col-reverse sm:flex-row gap-2.5 sm:gap-3">
              <button
                onClick={() => setIsEccModalOpen(false)}
                className="w-full sm:flex-1 min-h-[46px] px-4 py-2.5 bg-white border-2 border-[#d4c9b0] text-[#8b6347] rounded-xl font-mono text-xs sm:text-sm font-bold hover:bg-[#d4c9b0]/20 active:scale-95 transition-all flex items-center justify-center cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  setDieta(eccRecommendation.dietaSugerida);
                  setIsEccModalOpen(false);
                  alert('Dieta reajustada para ECC < 2.5 aplicada na formulação!');
                }}
                className="w-full sm:flex-[2] min-h-[46px] px-5 py-2.5 bg-[#2d5a27] hover:bg-[#1a3a0f] text-white rounded-xl font-mono text-xs sm:text-sm font-bold flex items-center justify-center gap-2 active:scale-95 transition-all shadow-md cursor-pointer"
              >
                <CheckCircle2 size={16} />
                Aplicar Dieta na Formulação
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
