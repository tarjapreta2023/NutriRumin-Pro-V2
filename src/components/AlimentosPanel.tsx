import React, { useState } from 'react';
import { Food } from '../types';
import { cn } from '../lib/utils';
import { Search, Filter, ArrowDown, ArrowUp, Plus, Edit2, Trash2, BarChart2, CheckSquare, Square, X, Printer, RefreshCw, BookOpen } from 'lucide-react';
import { buscarAlimentoPorGoogle } from '../services/googleSearch';
import { REFERENCE_INGREDIENTS } from '../data/referenceIngredients';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { doc, setDoc, deleteDoc, updateDoc, writeBatch } from 'firebase/firestore';

interface AlimentosPanelProps {
  foods: Food[];
  setFoods: (foods: Food[]) => void;
}

export default function AlimentosPanel({ foods, setFoods }: AlimentosPanelProps) {
  const [busca, setBusca] = useState('');
  const [debouncedBusca, setDebouncedBusca] = useState('');
  const [cat, setCat] = useState('');
  const [ord, setOrd] = useState('nome');

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Debounce logic for busca
  React.useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedBusca(busca);
      setCurrentPage(1); // Reset to first page on search
    }, 300);
    return () => clearTimeout(handler);
  }, [busca]);

  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [isRefModalOpen, setIsRefModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false);
  const [isBulkEditModalOpen, setIsBulkEditModalOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkEditValues, setBulkEditValues] = useState<Partial<Record<keyof Food, { value: number | string, active: boolean, mode: 'fixed' | 'percent' }>>>({});
  const [editingFood, setEditingFood] = useState<Food | null>(null);
  const [creatingFood, setCreatingFood] = useState<Partial<Food>>({ cat: 'volumoso', MS: 0, PB: 0, FDN: 0, FDA: 0, EM: 0, ENl: 0, ENm: 0, ENg: 0, Ca: 0, P: 0, preco: 0 });
  const [searchQuery, setSearchQuery] = useState('');
  const [refSearchQuery, setRefSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const filteredRefIngredients = REFERENCE_INGREDIENTS.filter(ref => 
    ref.nome.toLowerCase().includes(refSearchQuery.toLowerCase())
  );

  const filteredList = foods.filter(a =>
    (!debouncedBusca || a.nome.toLowerCase().includes(debouncedBusca.toLowerCase())) &&
    (!cat || a.cat === cat)
  ).sort((a: any, b: any) => {
    if (ord === 'nome') return a.nome.localeCompare(b.nome);
    if (ord === 'preco') return a.preco - b.preco;
    return b[ord] - a[ord];
  });

  const totalPages = Math.ceil(filteredList.length / itemsPerPage);
  const currentItems = filteredList.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const catL: any = { volumoso: '🌿 Volumoso', conc_ener: '⚡ Conc. Energético', conc_prot: '🫘 Conc. Proteico', subproduto: '♻️ Subproduto', mineral: '💊 Mineral' };

  const user = auth.currentUser;

  const handleSearchGoogle = async () => {
    if (!searchQuery || !user) return;
    setIsSearching(true);
    setSearchError(null);
    try {
      const result = await buscarAlimentoPorGoogle(searchQuery);
      if (result) {
        const existing = foods.find(f => f.id === result.id);
        if (!existing) {
          const foodRef = doc(db, 'users', user.uid, 'foods', result.id);
          await setDoc(foodRef, result);
          alert(`Alimento "${result.nome}" adicionado com sucesso!`);
        } else {
          alert('Este alimento já existe no banco de dados.');
        }
        setIsSearchModalOpen(false);
        setSearchQuery('');
      }
    } catch (error) {
      setSearchError(error instanceof Error ? error.message : 'Ocorreu um erro inesperado ao buscar o alimento.');
    }
    setIsSearching(false);
  };

  const addRefFood = async (food: Food) => {
    if (!user) return;
    if (!foods.find(f => f.id === food.id)) {
      try {
        const foodRef = doc(db, 'users', user.uid, 'foods', food.id);
        await setDoc(foodRef, food);
        alert(`Alimento "${food.nome}" adicionado do NRC/NASEM 2021!`);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/foods/${food.id}`);
      }
    } else {
      alert('Este alimento já existe no banco de dados.');
    }
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFood || !user) return;
    try {
      const foodRef = doc(db, 'users', user.uid, 'foods', editingFood.id);
      await setDoc(foodRef, editingFood);
      setIsEditModalOpen(false);
      setEditingFood(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/foods/${editingFood.id}`);
    }
  };

  const handleCreateSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
      const id = creatingFood.nome?.toLowerCase().replace(/\s+/g, '_') || Date.now().toString();
      const foodRef = doc(db, 'users', user.uid, 'foods', id);
      const newFood: Food = {
        id,
        nome: creatingFood.nome || 'Novo Alimento',
        cat: creatingFood.cat || 'volumoso',
        icon: '🌾',
        MS: creatingFood.MS || 0,
        PB: creatingFood.PB || 0,
        FDN: creatingFood.FDN || 0,
        FDA: creatingFood.FDA || 0,
        EM: creatingFood.EM || 0,
        ENl: creatingFood.ENl || 0,
        ENm: creatingFood.ENm || 0,
        ENg: creatingFood.ENg || 0,
        Ca: creatingFood.Ca || 0,
        P: creatingFood.P || 0,
        preco: creatingFood.preco || 0
      };
      await setDoc(foodRef, newFood);
      setIsCreateModalOpen(false);
      setCreatingFood({ cat: 'volumoso', MS: 0, PB: 0, FDN: 0, FDA: 0, EM: 0, ENl: 0, ENm: 0, ENg: 0, Ca: 0, P: 0, preco: 0 });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/foods/new`);
    }
  };

  const handleDelete = async (id: string) => {
    if (!user) return;
    if (confirm('Excluir este alimento do banco de dados?')) {
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'foods', id));
        const newSelected = new Set(selectedIds);
        newSelected.delete(id);
        setSelectedIds(newSelected);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `users/${user.uid}/foods/${id}`);
      }
    }
  };

  const handleBulkSave = async () => {
    if (!user) return;
    try {
      const batch = writeBatch(db);
      selectedIds.forEach(id => {
        const food = foods.find(f => f.id === id);
        if (!food) return;
        let newFood = { ...food };
        Object.entries(bulkEditValues).forEach(([field, config]) => {
          if (!config?.active) return;
          const key = field as keyof Food;
          const currentVal = (food[key] as number) || 0;
          const inputVal = parseFloat(config.value as string) || 0;
          if (config.mode === 'fixed') {
            (newFood as any)[key] = inputVal;
          } else {
            (newFood as any)[key] = currentVal * (1 + inputVal / 100);
          }
        });
        const foodRef = doc(db, 'users', user.uid, 'foods', id);
        batch.set(foodRef, newFood);
      });
      await batch.commit();
      setIsBulkEditModalOpen(false);
      setBulkEditValues({});
      setSelectedIds(new Set());
      alert(`Edição em massa aplicada a ${selectedIds.size} alimentos.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/foods/bulk`);
    }
  };

  const toggleSelect = (id: string) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  const selectedFoods = foods.filter(f => selectedIds.has(f.id));

  return (
    <div className="animate-in fade-in duration-200 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <span>Banco de Alimentos e Nutrição</span>
          </h1>
          <p className="text-slate-500 text-xs sm:text-sm mt-0.5">
            Bromatologia de forragens, concentrados e minerais · Padrão CQBAL 4.0 & NASEM 2021
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
          {selectedIds.size > 0 && (
            <div className="flex gap-2 w-full sm:w-auto animate-in zoom-in duration-150">
              <button 
                onClick={() => setIsCompareModalOpen(true)}
                className="flex-1 sm:flex-initial min-h-[42px] bg-blue-600 hover:bg-blue-500 active:scale-95 text-white px-3.5 py-2.5 sm:py-2 rounded-xl font-mono text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-xs"
              >
                <BarChart2 size={15} /> Comparar ({selectedIds.size})
              </button>
              <button 
                onClick={() => setIsBulkEditModalOpen(true)}
                className="flex-1 sm:flex-initial min-h-[42px] bg-amber-600 hover:bg-amber-500 active:scale-95 text-white px-3.5 py-2.5 sm:py-2 rounded-xl font-mono text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-xs"
              >
                <Edit2 size={15} /> Ajuste em Massa ({selectedIds.size})
              </button>
            </div>
          )}
          <button 
            onClick={() => setIsRefModalOpen(true)}
            className="flex-1 sm:flex-initial min-h-[42px] bg-white border border-slate-200 hover:bg-slate-50 active:scale-95 text-slate-700 px-3.5 py-2.5 sm:py-2 rounded-xl font-mono text-xs font-semibold flex items-center justify-center gap-1.5 transition-all shadow-xs"
          >
            <BookOpen size={15} className="text-amber-500" /> NASEM 2021
          </button>
          <button 
            onClick={() => setIsSearchModalOpen(true)}
            className="flex-1 sm:flex-initial min-h-[42px] bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100 active:scale-95 px-3.5 py-2.5 sm:py-2 rounded-xl font-mono text-xs font-semibold flex items-center justify-center gap-1.5 transition-all shadow-xs"
          >
            <Plus size={15} /> Pesquisa Gemini IA
          </button>
          <button 
            onClick={() => setIsCreateModalOpen(true)}
            className="w-full sm:w-auto min-h-[42px] bg-emerald-700 hover:bg-emerald-600 text-white px-4 py-2.5 sm:py-2 rounded-xl font-mono text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-sm active:scale-95"
          >
            <Plus size={15} /> Novo Alimento
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-6">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
            <input 
              type="text" 
              placeholder="Buscar ingrediente ou forragem..." 
              className="w-full pl-10 pr-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </div>
          <div className="relative">
            <Filter className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
            <select 
              className="w-full pl-10 pr-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
              value={cat}
              onChange={(e) => setCat(e.target.value)}
            >
              <option value="">Todas as Categorias</option>
              <option value="volumoso">🌿 Volumoso</option>
              <option value="conc_ener">⚡ Concentrado Energético</option>
              <option value="conc_prot">🫘 Concentrado Proteico</option>
              <option value="subproduto">♻️ Subproduto</option>
              <option value="mineral">💊 Mineral</option>
            </select>
          </div>
          <div className="relative">
            <ArrowDown className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
            <select 
              className="w-full pl-10 pr-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
              value={ord}
              onChange={(e) => setOrd(e.target.value)}
            >
              <option value="nome">Ordenar por Nome</option>
              <option value="preco">Preço (Menor primeiro ↑)</option>
              <option value="PB">Proteína Bruta (PB ↓)</option>
              <option value="EM">Energia Metabolizável (EM ↓)</option>
              <option value="FDN">Fibra (FDN ↑)</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-mono text-[11px] uppercase tracking-wider">
              <tr>
                <th className="p-3 text-center no-print w-10">
                  <button 
                    onClick={() => {
                      if (selectedIds.size === filteredList.length) setSelectedIds(new Set());
                      else setSelectedIds(new Set(filteredList.map(f => f.id)));
                    }}
                    className="text-slate-400 hover:text-emerald-700 transition-colors"
                  >
                    {selectedIds.size === filteredList.length ? <CheckSquare size={16} className="text-emerald-600" /> : <Square size={16} />}
                  </button>
                </th>
                <th className="p-3 text-left whitespace-nowrap">Alimento</th>
                <th className="p-3 text-left whitespace-nowrap">Categoria</th>
                <th className="p-3 text-right whitespace-nowrap">MS %</th>
                <th className="p-3 text-right whitespace-nowrap">PB %</th>
                <th className="p-3 text-right whitespace-nowrap">FDN %</th>
                <th className="p-3 text-right whitespace-nowrap">EM</th>
                <th className="p-3 text-right whitespace-nowrap">ENl</th>
                <th className="p-3 text-right whitespace-nowrap">Ca %</th>
                <th className="p-3 text-right whitespace-nowrap">P %</th>
                <th className="p-3 text-right whitespace-nowrap">Preço/kg</th>
                <th className="p-3 text-center whitespace-nowrap no-print w-24">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {currentItems.map(a => (
                <tr key={a.id} className={cn(
                  "hover:bg-slate-50/80 transition-colors",
                  selectedIds.has(a.id) && "bg-emerald-50/40"
                )}>
                  <td className="p-3 text-center no-print">
                    <button 
                      onClick={() => toggleSelect(a.id)}
                      className={cn(
                        "transition-colors",
                        selectedIds.has(a.id) ? "text-emerald-600" : "text-slate-300 hover:text-slate-600"
                      )}
                    >
                      {selectedIds.has(a.id) ? <CheckSquare size={17} /> : <Square size={17} />}
                    </button>
                  </td>
                  <td className="p-3 font-bold text-slate-900">
                    <div className="flex items-center gap-2">
                      <span>{a.icon}</span>
                      <span className="truncate max-w-[170px] sm:max-w-none">{a.nome}</span>
                      {a.isGoogle && (
                        <span 
                          className="bg-blue-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded shadow-2xs font-mono" 
                          title="Adicionado via Pesquisa Gemini AI"
                        >
                          Gemini
                        </span>
                      )}
                      {a.isReference && (
                        <span 
                          className="bg-amber-100 text-amber-800 border border-amber-300 text-[9px] font-bold px-1.5 py-0.5 rounded font-mono" 
                          title="Tabela de Referência NASEM 2021"
                        >
                          NASEM
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="p-3">
                    <span className="bg-slate-100 text-slate-700 border border-slate-200 px-2.5 py-0.5 rounded-full text-[10px] font-semibold font-mono">
                      {catL[a.cat]}
                    </span>
                  </td>
                  <td className="p-3 text-right font-mono text-slate-700">{a.MS}%</td>
                  <td className="p-3 text-right font-mono font-bold text-emerald-800">{a.PB}%</td>
                  <td className="p-3 text-right font-mono text-slate-600">{a.FDN}%</td>
                  <td className="p-3 text-right font-mono text-slate-700">{a.EM.toFixed(2)}</td>
                  <td className="p-3 text-right font-mono text-slate-700">{a.ENl.toFixed(2)}</td>
                  <td className="p-3 text-right font-mono text-slate-600">{a.Ca.toFixed(2)}%</td>
                  <td className="p-3 text-right font-mono text-slate-600">{a.P.toFixed(2)}%</td>
                  <td className="p-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                    R$ {a.preco.toFixed(2)}
                  </td>
                  <td className="p-3 no-print">
                    <div className="flex items-center justify-center gap-1">
                      <button 
                        onClick={() => { setEditingFood({...a}); setIsEditModalOpen(true); }}
                        className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-all"
                        title="Editar composição (Análise Laboratorial)"
                      >
                        <Edit2 size={15} />
                      </button>
                      <button 
                        onClick={() => handleDelete(a.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                        title="Excluir alimento"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-6 pt-5 border-t border-slate-100">
            <div className="text-xs text-slate-500 font-mono">
              Mostrando {Math.min(filteredList.length, (currentPage - 1) * itemsPerPage + 1)}-{Math.min(filteredList.length, currentPage * itemsPerPage)} de {filteredList.length} alimentos
            </div>
            <div className="flex items-center gap-1">
              <button 
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="p-2 border border-slate-200 rounded-xl disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-100 text-slate-700 transition-all"
              >
                <ArrowDown className="rotate-90" size={15} />
              </button>
              
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                <button
                  key={page}
                  onClick={() => setCurrentPage(page)}
                  className={cn(
                    "w-8 h-8 rounded-xl font-mono text-xs font-bold transition-all",
                    currentPage === page 
                      ? "bg-emerald-700 text-white shadow-xs" 
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  )}
                >
                  {page}
                </button>
              ))}

              <button 
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
                className="p-2 border border-slate-200 rounded-xl disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-100 text-slate-700 transition-all"
              >
                <ArrowDown className="-rotate-90" size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {isCompareModalOpen && (
        <div className="fixed inset-0 bg-black/60 z-[1000] flex items-center justify-center p-2.5 sm:p-4 md:p-6 backdrop-blur-sm no-print animate-in fade-in duration-200">
          <div className="bg-[#faf8f3] rounded-2xl p-4 sm:p-6 w-full max-w-5xl shadow-2xl relative max-h-[94vh] sm:max-h-[90vh] overflow-hidden flex flex-col border border-[#d4c9b0]/80">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <h3 className="font-display text-[1.2rem] sm:text-[1.5rem] text-[#2d5a27] font-bold flex items-center gap-2">
                  <BarChart2 size={24} className="sm:w-7 sm:h-7" /> Comparativo Nutricional
                </h3>
                <p className="text-[0.7rem] sm:text-[0.75rem] text-[#8b6347] font-mono uppercase tracking-wider">Análise lado a lado dos ingredientes selecionados</p>
              </div>
              <button 
                onClick={() => setIsCompareModalOpen(false)} 
                className="w-10 h-10 -mr-1 flex items-center justify-center rounded-xl text-slate-400 hover:text-[#c0392b] hover:bg-slate-200/60 active:scale-95 transition-all text-xl"
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>
            
            <div className="overflow-x-auto flex-1 border border-[#d4c9b0] rounded-xl bg-white">
              <table className="w-full text-[0.85rem] border-collapse">
                <thead className="bg-[#f1ede4] sticky top-0 z-10">
                  <tr>
                    <th className="p-3 sm:p-4 text-left border-b border-[#d4c9b0] bg-[#f1ede4] sticky left-0 z-20 w-[140px] sm:w-[180px] font-bold text-xs sm:text-sm">Atributo</th>
                    {selectedFoods.map(f => (
                      <th key={f.id} className="p-3 sm:p-4 text-center border-b border-l border-[#d4c9b0] min-w-[130px] sm:min-w-[150px]">
                        <div className="text-xl sm:text-2xl mb-1">{f.icon}</div>
                        <div className="font-bold text-[#2d5a27] leading-tight text-xs sm:text-sm">{f.nome}</div>
                        <div className="text-[0.6rem] text-[#999] mt-1 uppercase font-mono">{catL[f.cat]}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <CompareRow label="Matéria Seca (MS%)" field="MS" suffix="%" items={selectedFoods} />
                  <CompareRow label="Proteína Bruta (PB%)" field="PB" suffix="%" items={selectedFoods} highlight="max" />
                  <CompareRow label="FDN (%)" field="FDN" suffix="%" items={selectedFoods} highlight="min" />
                  <CompareRow label="FDA (%)" field="FDA" suffix="%" items={selectedFoods} />
                  <CompareRow label="Energia Metab. (EM)" field="EM" items={selectedFoods} highlight="max" />
                  <CompareRow label="Energia Líquida (ENl)" field="ENl" items={selectedFoods} highlight="max" />
                  <CompareRow label="Cálcio (Ca%)" field="Ca" suffix="%" items={selectedFoods} />
                  <CompareRow label="Fósforo (P%)" field="P" suffix="%" items={selectedFoods} />
                  <CompareRow label="Preço (R$/kg)" field="preco" prefix="R$ " items={selectedFoods} highlight="min" />
                </tbody>
              </table>
            </div>
            
            <div className="mt-4 pt-3 border-t border-[#d4c9b0]/60 flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
              <div className="text-[0.68rem] text-[#aaa] font-mono italic">
                * Valores destacados em verde indicam o melhor índice para o parâmetro.
              </div>
              <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
                <button 
                  onClick={() => setSelectedIds(new Set())}
                  className="min-h-[44px] px-4 py-2.5 border-2 border-[#c0392b]/30 text-[#c0392b] rounded-xl font-mono text-xs font-bold hover:bg-[#c0392b]/10 active:scale-95 transition-all flex items-center justify-center cursor-pointer"
                >
                  Limpar Seleção
                </button>
                <button 
                  onClick={() => { window.focus(); setTimeout(() => window.print(), 100); }}
                  className="min-h-[44px] px-4 py-2.5 bg-[#2d5a27] text-white rounded-xl font-mono text-xs font-bold hover:bg-[#1a3a0f] active:scale-95 transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Printer size={16} /> Imprimir Comparativo
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isBulkEditModalOpen && (
        <div className="fixed inset-0 bg-black/60 z-[1000] flex items-center justify-center p-2.5 sm:p-4 md:p-6 backdrop-blur-sm no-print animate-in fade-in duration-200">
          <div className="bg-[#faf8f3] rounded-2xl p-4 sm:p-6 w-full max-w-2xl shadow-2xl relative max-h-[94vh] sm:max-h-[90vh] overflow-hidden flex flex-col border border-[#d4c9b0]/80">
            <div className="flex items-start justify-between gap-3 mb-2">
              <div>
                <h3 className="font-display text-[1.2rem] sm:text-[1.5rem] text-[#2d5a27] font-bold flex items-center gap-2">
                  <Edit2 size={24} className="sm:w-7 sm:h-7" /> Edição em Massa
                </h3>
                <p className="text-[0.7rem] sm:text-[0.75rem] text-[#8b6347] font-mono uppercase tracking-wider">
                  Ajustando {selectedIds.size} alimentos simultaneamente
                </p>
              </div>
              <button 
                onClick={() => setIsBulkEditModalOpen(false)} 
                className="w-10 h-10 -mr-1 flex items-center justify-center rounded-xl text-slate-400 hover:text-[#c0392b] hover:bg-slate-200/60 active:scale-95 transition-all text-xl"
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto pr-2 space-y-4">
              {[
                { label: 'Matéria Seca (MS%)', field: 'MS' },
                { label: 'Proteína Bruta (PB%)', field: 'PB' },
                { label: 'FDN (%)', field: 'FDN' },
                { label: 'FDA (%)', field: 'FDA' },
                { label: 'Energia Metab. (EM)', field: 'EM' },
                { label: 'Energia Líquida (ENl)', field: 'ENl' },
                { label: 'Cálcio (Ca%)', field: 'Ca' },
                { label: 'Fósforo (P%)', field: 'P' },
                { label: 'Preço (R$/kg)', field: 'preco' },
              ].map((item) => (
                <div key={item.field} className={cn(
                  "p-4 rounded-xl border-1.5 transition-all",
                  bulkEditValues[item.field as keyof Food]?.active 
                    ? "bg-white border-[#2d5a27] shadow-sm" 
                    : "bg-[#f5f2eb] border-[#d4c9b0] opacity-60"
                )}>
                  <div className="flex items-center justify-between mb-3">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={bulkEditValues[item.field as keyof Food]?.active || false}
                        onChange={(e) => setBulkEditValues({
                          ...bulkEditValues,
                          [item.field]: { 
                            value: bulkEditValues[item.field as keyof Food]?.value || '', 
                            active: e.target.checked,
                            mode: bulkEditValues[item.field as keyof Food]?.mode || 'fixed'
                          }
                        })}
                        className="w-4 h-4 rounded border-[#d4c9b0] text-[#2d5a27] focus:ring-[#2d5a27]"
                      />
                      <span className="font-bold text-[#1a3a0f] text-sm">{item.label}</span>
                    </label>
                    {bulkEditValues[item.field as keyof Food]?.active && (
                      <div className="flex bg-[#f1ede4] rounded-lg p-0.5 border border-[#d4c9b0]">
                        <button 
                          onClick={() => setBulkEditValues({
                            ...bulkEditValues,
                            [item.field]: { ...bulkEditValues[item.field as keyof Food]!, mode: 'fixed' }
                          })}
                          className={cn(
                            "px-3 py-1 rounded text-[0.6rem] font-bold uppercase transition-all",
                            bulkEditValues[item.field as keyof Food]?.mode === 'fixed' ? "bg-white text-[#2d5a27] shadow-sm" : "text-[#999]"
                          )}
                        >
                          Valor Fixo
                        </button>
                        <button 
                          onClick={() => setBulkEditValues({
                            ...bulkEditValues,
                            [item.field]: { ...bulkEditValues[item.field as keyof Food]!, mode: 'percent' }
                          })}
                          className={cn(
                            "px-3 py-1 rounded text-[0.6rem] font-bold uppercase transition-all",
                            bulkEditValues[item.field as keyof Food]?.mode === 'percent' ? "bg-white text-[#2d5a27] shadow-sm" : "text-[#999]"
                          )}
                        >
                          Ajuste (%)
                        </button>
                      </div>
                    )}
                  </div>
                  
                  {bulkEditValues[item.field as keyof Food]?.active && (
                    <div className="flex gap-2 animate-in slide-in-from-top-1 duration-200">
                      <input 
                        type="number"
                        step="0.01"
                        placeholder={bulkEditValues[item.field as keyof Food]?.mode === 'fixed' ? "Novo valor..." : "Ex: +10 ou -5"}
                        className="flex-1 px-3 py-2 bg-white border border-[#d4c9b0] rounded-lg font-mono text-sm focus:border-[#2d5a27] outline-none"
                        value={bulkEditValues[item.field as keyof Food]?.value || ''}
                        onChange={(e) => setBulkEditValues({
                          ...bulkEditValues,
                          [item.field]: { ...bulkEditValues[item.field as keyof Food]!, value: e.target.value }
                        })}
                      />
                      <span className="bg-[#fcfaf6] border border-[#d4c9b0] px-3 py-2 rounded-lg font-mono text-[0.7rem] flex items-center">
                        {bulkEditValues[item.field as keyof Food]?.mode === 'percent' ? '%' : (item.field === 'EM' || item.field === 'ENl' ? 'Mcal' : '%')}
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-4 pt-3 border-t border-[#d4c9b0]/60 flex flex-col-reverse sm:flex-row gap-2.5 sm:gap-3">
              <button 
                onClick={() => setIsBulkEditModalOpen(false)}
                className="w-full sm:flex-1 min-h-[46px] px-4 py-2.5 border-2 border-[#d4c9b0] text-[#8b6347] rounded-xl font-mono text-xs sm:text-sm font-bold hover:bg-[#d4c9b0]/20 active:scale-95 transition-all flex items-center justify-center cursor-pointer"
              >
                Cancelar
              </button>
              <button 
                onClick={handleBulkSave}
                disabled={!Object.values(bulkEditValues).some(v => v.active)}
                className="w-full sm:flex-[2] min-h-[46px] px-4 py-2.5 bg-[#2d5a27] text-white rounded-xl font-mono text-xs sm:text-sm font-bold hover:bg-[#1a3a0f] active:scale-95 transition-all shadow-md disabled:opacity-50 disabled:grayscale flex items-center justify-center cursor-pointer"
              >
                Aplicar em {selectedIds.size} Alimentos
              </button>
            </div>
          </div>
        </div>
      )}

      {isCreateModalOpen && (
        <div className="fixed inset-0 bg-black/60 z-[1000] flex items-center justify-center p-2.5 sm:p-4 md:p-6 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#faf8f3] rounded-2xl w-full max-w-2xl max-h-[94vh] sm:max-h-[90vh] shadow-2xl relative flex flex-col border border-[#d4c9b0]/80 overflow-hidden">
            {/* Header */}
            <div className="p-4 sm:p-6 pb-3 border-b border-[#d4c9b0]/60 flex items-center justify-between gap-3 bg-[#faf8f3]">
              <div>
                <h3 className="font-display text-[1.15rem] sm:text-[1.3rem] text-[#2d5a27] font-bold">Adicionar Novo Alimento</h3>
                <p className="text-[0.7rem] sm:text-[0.75rem] text-[#8b6347] font-mono uppercase tracking-wider">Preencha os dados laboratoriais</p>
              </div>
              <button 
                onClick={() => setIsCreateModalOpen(false)} 
                className="w-10 h-10 -mr-1 flex items-center justify-center rounded-xl text-slate-400 hover:text-[#c0392b] hover:bg-slate-200/60 active:scale-95 transition-all text-xl"
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>
            
            <form onSubmit={handleCreateSave} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                <div className="sm:col-span-2">
                  <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#8b6347] uppercase tracking-wider mb-1.5">Nome do Alimento *</label>
                  <input 
                    type="text" 
                    required
                    value={creatingFood.nome || ''}
                    onChange={(e) => setCreatingFood({...creatingFood, nome: e.target.value})}
                    placeholder="Ex: Silagem de Milho Grão Úmido"
                    className="w-full px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border-1.5 border-[#d4c9b0] rounded-xl font-serif text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none"
                  />
                </div>
                <div>
                   <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#8b6347] uppercase tracking-wider mb-1.5">Categoria</label>
                   <select 
                     value={creatingFood.cat}
                     onChange={(e) => setCreatingFood({...creatingFood, cat: e.target.value as any})}
                     className="w-full px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border-1.5 border-[#d4c9b0] rounded-xl font-serif text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none cursor-pointer"
                   >
                     {Object.entries(catL).map(([k, v]) => <option key={k} value={k}>{v as string}</option>)}
                   </select>
                </div>
                <div>
                  <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#8b6347] uppercase tracking-wider mb-1.5">Matéria Seca (MS%)</label>
                  <input 
                    type="number" step="0.1"
                    value={creatingFood.MS}
                    onChange={(e) => setCreatingFood({...creatingFood, MS: parseFloat(e.target.value)})}
                    className="w-full px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border-1.5 border-[#d4c9b0] rounded-xl font-mono text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#8b6347] uppercase tracking-wider mb-1.5">Proteína Bruta (PB%)</label>
                  <input 
                    type="number" step="0.1"
                    value={creatingFood.PB}
                    onChange={(e) => setCreatingFood({...creatingFood, PB: parseFloat(e.target.value)})}
                    className="w-full px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border-1.5 border-[#d4c9b0] rounded-xl font-mono text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#8b6347] uppercase tracking-wider mb-1.5">FDN (%)</label>
                  <input 
                    type="number" step="0.1"
                    value={creatingFood.FDN}
                    onChange={(e) => setCreatingFood({...creatingFood, FDN: parseFloat(e.target.value)})}
                    className="w-full px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border-1.5 border-[#d4c9b0] rounded-xl font-mono text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#8b6347] uppercase tracking-wider mb-1.5">FDA (%)</label>
                  <input 
                    type="number" step="0.1"
                    value={creatingFood.FDA}
                    onChange={(e) => setCreatingFood({...creatingFood, FDA: parseFloat(e.target.value)})}
                    className="w-full px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border-1.5 border-[#d4c9b0] rounded-xl font-mono text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#8b6347] uppercase tracking-wider mb-1.5">Energia Metab. (EM Mcal/kg)</label>
                  <input 
                    type="number" step="0.01"
                    value={creatingFood.EM}
                    onChange={(e) => setCreatingFood({...creatingFood, EM: parseFloat(e.target.value)})}
                    className="w-full px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border-1.5 border-[#d4c9b0] rounded-xl font-mono text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#8b6347] uppercase tracking-wider mb-1.5">Energia Líquida (ENl Mcal/kg)</label>
                  <input 
                    type="number" step="0.01"
                    value={creatingFood.ENl}
                    onChange={(e) => setCreatingFood({...creatingFood, ENl: parseFloat(e.target.value)})}
                    className="w-full px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border-1.5 border-[#d4c9b0] rounded-xl font-mono text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#8b6347] uppercase tracking-wider mb-1.5">Cálcio (Ca%)</label>
                  <input 
                    type="number" step="0.01"
                    value={creatingFood.Ca}
                    onChange={(e) => setCreatingFood({...creatingFood, Ca: parseFloat(e.target.value)})}
                    className="w-full px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border-1.5 border-[#d4c9b0] rounded-xl font-mono text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#8b6347] uppercase tracking-wider mb-1.5">Fósforo (P%)</label>
                  <input 
                    type="number" step="0.01"
                    value={creatingFood.P}
                    onChange={(e) => setCreatingFood({...creatingFood, P: parseFloat(e.target.value)})}
                    className="w-full px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border-1.5 border-[#d4c9b0] rounded-xl font-mono text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#8b6347] uppercase tracking-wider mb-1.5">Preço (R$/kg)</label>
                  <input 
                    type="number" step="0.01"
                    value={creatingFood.preco}
                    onChange={(e) => setCreatingFood({...creatingFood, preco: parseFloat(e.target.value)})}
                    className="w-full px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border-1.5 border-[#d4c9b0] rounded-xl font-mono text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none"
                  />
                </div>
              </div>
              
              <div className="flex flex-col-reverse sm:flex-row gap-2.5 sm:gap-3 pt-4 border-t border-[#d4c9b0]/60">
                <button 
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="w-full sm:flex-1 min-h-[46px] px-4 py-2.5 border-2 border-[#d4c9b0] text-[#8b6347] rounded-xl font-mono text-xs sm:text-sm font-bold hover:bg-[#d4c9b0]/20 active:scale-95 transition-all flex items-center justify-center cursor-pointer"
                >
                  Cancelar
                </button>
                <button 
                  type="submit"
                  className="w-full sm:flex-1 min-h-[46px] px-4 py-2.5 bg-[#2d5a27] text-white rounded-xl font-mono text-xs sm:text-sm font-bold hover:bg-[#1a3a0f] active:scale-95 transition-all shadow-md flex items-center justify-center cursor-pointer"
                >
                  Salvar Novo Alimento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isSearchModalOpen && (
        <div className="fixed inset-0 bg-black/60 z-[1000] flex items-center justify-center p-2.5 sm:p-4 md:p-6 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#faf8f3] rounded-2xl p-4 sm:p-6 w-full max-w-md shadow-2xl relative max-h-[94vh] overflow-y-auto border border-[#d4c9b0]/80">
            <div className="flex items-start justify-between gap-3 mb-3">
              <h3 className="font-display text-[1.15rem] sm:text-[1.3rem] text-[#2d5a27] font-bold">Pesquisa de Alimentos via IA</h3>
              <button 
                onClick={() => { setIsSearchModalOpen(false); setSearchError(null); }} 
                className="w-10 h-10 -mr-1 flex items-center justify-center rounded-xl text-slate-400 hover:text-[#c0392b] hover:bg-slate-200/60 active:scale-95 transition-all text-xl"
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>
            
            {searchError && (
              <div className="mb-4 p-3.5 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-[0.78rem] font-mono space-y-2.5 animate-in fade-in zoom-in duration-200">
                <div className="flex items-start gap-2">
                  <span className="mt-0.5 text-base">ℹ️</span>
                  <span className="leading-snug">{searchError}</span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2 pt-1 border-t border-amber-200/60">
                  <button
                    type="button"
                    onClick={() => {
                      setIsSearchModalOpen(false);
                      setSearchError(null);
                      setRefSearchQuery(searchQuery);
                      setIsRefModalOpen(true);
                    }}
                    className="flex-1 min-h-[40px] bg-[#2d5a27] hover:bg-[#1a3a0f] active:scale-95 text-white py-2 px-3 rounded-lg text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <BookOpen size={14} /> Biblioteca NASEM
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsSearchModalOpen(false);
                      setSearchError(null);
                      setCreatingFood(prev => ({ ...prev, nome: searchQuery }));
                      setIsCreateModalOpen(true);
                    }}
                    className="flex-1 min-h-[40px] bg-white hover:bg-slate-50 active:scale-95 border border-[#d4c9b0] text-[#8b6347] py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus size={14} /> Cadastrar Manual
                  </button>
                </div>
              </div>
            )}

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
                      Importar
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
              <span>* NASEM Dairy 2021 & BR-Corte 3.0.</span>
              <span className="font-bold">{filteredRefIngredients.length} itens</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CompareRow({ label, field, suffix = '', prefix = '', items, highlight }: { label: string, field: keyof Food, suffix?: string, prefix?: string, items: Food[], highlight?: 'max' | 'min' }) {
  const values = items.map(i => i[field] as number);
  const bestValue = highlight === 'max' ? Math.max(...values) : highlight === 'min' ? Math.min(...values) : null;

  return (
    <tr>
      <td className="p-4 text-left font-mono text-[0.7rem] font-bold text-[#8b6347] uppercase bg-[#fcfaf6] sticky left-0 z-10 border-b border-[#d4c9b0]">{label}</td>
      {items.map(item => {
        const val = item[field] as number;
        const isBest = bestValue !== null && val === bestValue;
        return (
          <td key={item.id} className={cn(
            "p-4 text-center border-b border-l border-[#d4c9b0] font-mono text-[0.9rem]",
            isBest && "bg-[#4a8c42]/10 text-[#2d5a27] font-bold"
          )}>
            {prefix}{typeof val === 'number' ? val.toFixed(field === 'EM' || field === 'ENl' || field === 'Ca' || field === 'P' || field === 'preco' ? 2 : 1) : val}{suffix}
          </td>
        );
      })}
    </tr>
  );
}
