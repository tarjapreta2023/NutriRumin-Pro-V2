import React, { useState } from 'react';
import { Animal } from '../types';
import { cn } from '../lib/utils';
import { 
  Plus, 
  Search, 
  Filter, 
  LayoutGrid, 
  List, 
  Layers, 
  Milk, 
  Flame, 
  AlertTriangle, 
  ArrowUpDown, 
  X, 
  ChevronRight,
  TrendingUp,
  Tag
} from 'lucide-react';

interface RebanhoPanelProps {
  rebanho: Animal[];
  lotes: { id: string; nome: string }[];
  onAddLote: (nome: string) => void;
  onDeleteLote: (id: string) => void;
  onSelectAnimal: (id: string) => void;
  onAddAnimal: () => void;
  selectedAnimalId: string | null;
}

export default function RebanhoPanel({ 
  rebanho, 
  lotes, 
  onAddLote, 
  onDeleteLote, 
  onSelectAnimal, 
  onAddAnimal, 
  selectedAnimalId 
}: RebanhoPanelProps) {
  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('');
  const [filtroLote, setFiltroLote] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('');
  const [ord, setOrd] = useState('brinco');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [novoLoteNome, setNovoLoteNome] = useState('');
  const [showLoteModal, setShowLoteModal] = useState(false);

  const statusLabel: Record<string, string> = { 
    lactando: 'Lactação', 
    seca: 'Período Seco', 
    prenhe: 'Prenhe', 
    recria: 'Recria', 
    descarte: 'Descarte', 
    engorda: 'Engorda', 
    terminacao: 'Terminação', 
    cria: 'Cria' 
  };

  const statusStyle: Record<string, { bg: string; text: string; dot: string }> = {
    lactando: { bg: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-800', dot: 'bg-emerald-500' },
    seca: { bg: 'bg-amber-50 border-amber-200', text: 'text-amber-800', dot: 'bg-amber-500' },
    prenhe: { bg: 'bg-blue-50 border-blue-200', text: 'text-blue-800', dot: 'bg-blue-500' },
    recria: { bg: 'bg-purple-50 border-purple-200', text: 'text-purple-800', dot: 'bg-purple-500' },
    descarte: { bg: 'bg-rose-50 border-rose-200', text: 'text-rose-800', dot: 'bg-rose-500' },
    engorda: { bg: 'bg-orange-50 border-orange-200', text: 'text-orange-800', dot: 'bg-orange-500' },
    terminacao: { bg: 'bg-red-50 border-red-200', text: 'text-red-800', dot: 'bg-red-500' },
    cria: { bg: 'bg-cyan-50 border-cyan-200', text: 'text-cyan-800', dot: 'bg-cyan-500' }
  };

  const stats = {
    total: rebanho.length,
    lactando: rebanho.filter(a => a.status === 'lactando').length,
    prenhe: rebanho.filter(a => a.status === 'prenhe').length,
    seca: rebanho.filter(a => a.status === 'seca').length,
    prodTotal: rebanho.filter(a => a.tipo === 'leite').reduce((s, a) => s + (a.producao || 0), 0),
    prodMedia: rebanho.filter(a => a.status === 'lactando').length ? 
      rebanho.filter(a => a.tipo === 'leite').reduce((s, a) => s + (a.producao || 0), 0) / rebanho.filter(a => a.status === 'lactando').length : 0
  };

  // Filter and sort list
  const filteredList = rebanho.filter(a => {
    const matchBusca = !busca || 
      a.brinco.toLowerCase().includes(busca.toLowerCase()) || 
      (a.nome && a.nome.toLowerCase().includes(busca.toLowerCase())) || 
      (a.raca && a.raca.toLowerCase().includes(busca.toLowerCase()));
    const matchStatus = !filtroStatus || a.status === filtroStatus;
    const matchLote = !filtroLote || a.lote === filtroLote;
    const matchTipo = !filtroTipo || a.tipo === filtroTipo;
    return matchBusca && matchStatus && matchLote && matchTipo;
  }).sort((a: any, b: any) => {
    if (ord === 'brinco') return a.brinco.localeCompare(b.brinco, undefined, { numeric: true });
    if (ord === 'nome') return (a.nome || '').localeCompare(b.nome || '');
    if (ord === 'producao') return (b.producao || 0) - (a.producao || 0);
    if (ord === 'ecc') return (b.ecc || 0) - (a.ecc || 0);
    if (ord === 'peso') return (b.peso || 0) - (a.peso || 0);
    return 0;
  });

  // Count animals per lote
  const loteCount = (nomeLote: string) => rebanho.filter(a => a.lote === nomeLote).length;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      
      {/* Top Banner & Primary Stats */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            <span>Gestão do Rebanho</span>
            <span className="text-xs font-mono font-bold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full">
              {rebanho.length} {rebanho.length === 1 ? 'animal' : 'animais'}
            </span>
          </h1>
          <p className="text-slate-500 text-xs sm:text-sm mt-0.5">
            Acompanhamento biométrico, zootécnico e nutricional em tempo real
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setShowLoteModal(true)}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200 hover:border-slate-300 text-slate-700 shadow-sm flex items-center gap-2 transition-all active:scale-95"
          >
            <Layers size={15} className="text-slate-500" />
            <span>Gerenciar Lotes ({lotes.length})</span>
          </button>
          
          <button
            id="btn-adicionar-animal"
            onClick={onAddAnimal}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-700 hover:bg-emerald-800 active:scale-95 text-white shadow-md shadow-emerald-900/20 flex items-center gap-2 transition-all"
          >
            <Plus size={16} />
            <span>Cadastrar Animal</span>
          </button>
        </div>
      </div>

      {/* Modern Interactive KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div 
          onClick={() => setFiltroStatus('')}
          className={cn(
            "bg-white border rounded-2xl p-3.5 shadow-sm cursor-pointer transition-all hover:-translate-y-0.5 hover:shadow-md",
            filtroStatus === '' ? "border-emerald-500 ring-1 ring-emerald-500/20" : "border-slate-200"
          )}
        >
          <div className="text-[11px] font-mono text-slate-400 uppercase font-semibold">Total do Rebanho</div>
          <div className="text-2xl font-black text-slate-900 mt-1">{stats.total}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">100% dos animais</div>
        </div>

        <div 
          onClick={() => setFiltroStatus(filtroStatus === 'lactando' ? '' : 'lactando')}
          className={cn(
            "bg-white border rounded-2xl p-3.5 shadow-sm cursor-pointer transition-all hover:-translate-y-0.5 hover:shadow-md",
            filtroStatus === 'lactando' ? "border-emerald-500 ring-1 ring-emerald-500/20 bg-emerald-50/20" : "border-slate-200"
          )}
        >
          <div className="text-[11px] font-mono text-emerald-700 uppercase font-semibold flex items-center justify-between">
            <span>Em Lactação</span>
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
          </div>
          <div className="text-2xl font-black text-emerald-800 mt-1">{stats.lactando}</div>
          <div className="text-[11px] text-emerald-600 mt-0.5">
            {stats.total ? Math.round((stats.lactando / stats.total) * 100) : 0}% do plantel
          </div>
        </div>

        <div 
          onClick={() => setFiltroStatus(filtroStatus === 'prenhe' ? '' : 'prenhe')}
          className={cn(
            "bg-white border rounded-2xl p-3.5 shadow-sm cursor-pointer transition-all hover:-translate-y-0.5 hover:shadow-md",
            filtroStatus === 'prenhe' ? "border-blue-500 ring-1 ring-blue-500/20 bg-blue-50/20" : "border-slate-200"
          )}
        >
          <div className="text-[11px] font-mono text-blue-700 uppercase font-semibold flex items-center justify-between">
            <span>Fêmeas Prenhes</span>
            <span className="w-2 h-2 rounded-full bg-blue-500"></span>
          </div>
          <div className="text-2xl font-black text-blue-800 mt-1">{stats.prenhe}</div>
          <div className="text-[11px] text-blue-600 mt-0.5">Gestação confirmada</div>
        </div>

        <div 
          onClick={() => setFiltroStatus(filtroStatus === 'seca' ? '' : 'seca')}
          className={cn(
            "bg-white border rounded-2xl p-3.5 shadow-sm cursor-pointer transition-all hover:-translate-y-0.5 hover:shadow-md",
            filtroStatus === 'seca' ? "border-amber-500 ring-1 ring-amber-500/20 bg-amber-50/20" : "border-slate-200"
          )}
        >
          <div className="text-[11px] font-mono text-amber-700 uppercase font-semibold flex items-center justify-between">
            <span>Período Seco</span>
            <span className="w-2 h-2 rounded-full bg-amber-500"></span>
          </div>
          <div className="text-2xl font-black text-amber-800 mt-1">{stats.seca}</div>
          <div className="text-[11px] text-amber-600 mt-0.5">Pré-parto e transição</div>
        </div>

        <div className="bg-gradient-to-br from-emerald-900 to-emerald-950 text-white rounded-2xl p-3.5 shadow-md col-span-2 sm:col-span-1 border border-emerald-800">
          <div className="text-[11px] font-mono text-emerald-300 uppercase font-semibold flex items-center justify-between">
            <span>Prod. Média</span>
            <TrendingUp size={14} className="text-amber-400" />
          </div>
          <div className="text-2xl font-black text-white mt-1">
            {stats.prodMedia.toFixed(1)} <span className="text-sm font-normal text-emerald-300">L/dia</span>
          </div>
          <div className="text-[11px] text-emerald-300/80 mt-0.5">
            Total: {stats.prodTotal.toFixed(0)} L/dia
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-4 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          
          {/* Main Search Input */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input 
              type="text" 
              placeholder="Buscar por brinco, nome do animal ou raça..." 
              className="w-full pl-10 pr-9 py-2.5 bg-slate-50 hover:bg-slate-100/70 focus:bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/15 transition-all placeholder:text-slate-400"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
            {busca && (
              <button 
                onClick={() => setBusca('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Quick Selectors & View Mode Toggle */}
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            {/* Status Selector */}
            <select 
              className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 outline-none focus:border-emerald-600 cursor-pointer"
              value={filtroStatus}
              onChange={(e) => setFiltroStatus(e.target.value)}
            >
              <option value="">Todos os Status</option>
              {Object.keys(statusLabel).map(k => (
                <option key={k} value={k}>{statusLabel[k]}</option>
              ))}
            </select>

            {/* Lote Selector */}
            <select 
              className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 outline-none focus:border-emerald-600 cursor-pointer"
              value={filtroLote}
              onChange={(e) => setFiltroLote(e.target.value)}
            >
              <option value="">Todos os Lotes</option>
              {lotes.map(l => (
                <option key={l.id} value={l.nome}>{l.nome} ({loteCount(l.nome)})</option>
              ))}
            </select>

            {/* Sort Selector */}
            <select 
              className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 outline-none focus:border-emerald-600 cursor-pointer"
              value={ord}
              onChange={(e) => setOrd(e.target.value)}
            >
              <option value="brinco">Ordenar: Brinco</option>
              <option value="producao">Ordenar: Produção (L)</option>
              <option value="ecc">Ordenar: ECC</option>
              <option value="peso">Ordenar: Peso (kg)</option>
              <option value="nome">Ordenar: Nome</option>
            </select>

            {/* View Mode Toggle */}
            <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200">
              <button
                onClick={() => setViewMode('grid')}
                className={cn(
                  "p-2 rounded-lg transition-all",
                  viewMode === 'grid' ? "bg-white text-emerald-800 shadow-sm font-bold" : "text-slate-500 hover:text-slate-800"
                )}
                title="Visualização em Cards"
              >
                <LayoutGrid size={16} />
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={cn(
                  "p-2 rounded-lg transition-all",
                  viewMode === 'table' ? "bg-white text-emerald-800 shadow-sm font-bold" : "text-slate-500 hover:text-slate-800"
                )}
                title="Visualização em Tabela"
              >
                <List size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* Lote quick filter pills */}
        {lotes.length > 0 && (
          <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100 overflow-x-auto scrollbar-hide">
            <span className="text-[11px] font-mono font-semibold text-slate-400 uppercase mr-1">Lotes:</span>
            <button
              onClick={() => setFiltroLote('')}
              className={cn(
                "px-2.5 py-1 rounded-lg text-xs font-medium transition-all whitespace-nowrap",
                !filtroLote ? "bg-emerald-700 text-white font-semibold shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              )}
            >
              Todos ({rebanho.length})
            </button>
            {lotes.map(l => {
              const count = loteCount(l.nome);
              return (
                <button
                  key={l.id}
                  onClick={() => setFiltroLote(filtroLote === l.nome ? '' : l.nome)}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 whitespace-nowrap",
                    filtroLote === l.nome 
                      ? "bg-emerald-700 text-white font-semibold shadow-sm" 
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  )}
                >
                  <span>{l.nome}</span>
                  <span className={cn(
                    "text-[10px] font-mono px-1 rounded-full",
                    filtroLote === l.nome ? "bg-emerald-800 text-emerald-100" : "bg-slate-200 text-slate-600"
                  )}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main List Display: Grid or Table */}
      {filteredList.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-sm">
          <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-3 text-2xl">
            🐄
          </div>
          <h3 className="text-base font-bold text-slate-800">Nenhum animal encontrado</h3>
          <p className="text-slate-500 text-xs mt-1 max-w-sm mx-auto">
            Não há animais correspondentes aos filtros aplicados. Tente ajustar os termos de busca.
          </p>
          {(busca || filtroStatus || filtroLote || filtroTipo) && (
            <button
              onClick={() => { setBusca(''); setFiltroStatus(''); setFiltroLote(''); setFiltroTipo(''); }}
              className="mt-4 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors"
            >
              Limpar Filtros
            </button>
          )}
        </div>
      ) : viewMode === 'grid' ? (
        /* Modern Animal Cards Grid */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredList.map(a => {
            const style = statusStyle[a.status] || { bg: 'bg-slate-50 border-slate-200', text: 'text-slate-700', dot: 'bg-slate-400' };
            const isSelected = selectedAnimalId === a.id;

            return (
              <div 
                key={a.id} 
                onClick={() => onSelectAnimal(a.id)}
                className={cn(
                  "bg-white border rounded-2xl p-4 cursor-pointer transition-all duration-200 relative group flex flex-col justify-between",
                  isSelected 
                    ? "border-emerald-600 shadow-md ring-2 ring-emerald-500/20" 
                    : "border-slate-200/90 hover:border-emerald-400 hover:shadow-lg hover:-translate-y-0.5"
                )}
              >
                {/* Header of Card */}
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "w-11 h-11 rounded-xl flex items-center justify-center text-lg font-bold border shadow-inner transition-colors",
                        a.tipo === 'leite' 
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200 group-hover:bg-emerald-100" 
                          : "bg-amber-50 text-amber-700 border-amber-200 group-hover:bg-amber-100"
                      )}>
                        {a.tipo === 'leite' ? '🥛' : '🥩'}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-black text-emerald-800 bg-emerald-50 border border-emerald-200/60 px-1.5 py-0.5 rounded">
                            #{a.brinco}
                          </span>
                          {a.lote && (
                            <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                              {a.lote}
                            </span>
                          )}
                        </div>
                        <h4 className="font-bold text-sm text-slate-900 mt-0.5 line-clamp-1 group-hover:text-emerald-800 transition-colors">
                          {a.nome || 'Sem nome cadastrado'}
                        </h4>
                      </div>
                    </div>

                    {/* Status Badge */}
                    <span className={cn(
                      "px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border flex items-center gap-1 whitespace-nowrap",
                      style.bg, style.text
                    )}>
                      <span className={cn("w-1.5 h-1.5 rounded-full", style.dot)}></span>
                      {statusLabel[a.status] || a.status}
                    </span>
                  </div>

                  {/* Breed and Type tag */}
                  <div className="text-[11px] text-slate-500 mb-3 flex items-center gap-2">
                    <span className="capitalize">{a.raca || 'Raça não inf.'}</span>
                    <span>·</span>
                    <span className="uppercase text-[10px] font-mono">{a.tipo}</span>
                  </div>
                </div>

                {/* Metrics Pill Grid */}
                <div className="grid grid-cols-3 gap-1.5 pt-3 border-t border-slate-100 text-center">
                  <div className="bg-slate-50 rounded-xl p-1.5 border border-slate-100">
                    <div className="font-mono text-xs font-bold text-slate-800">{a.peso || '—'} <span className="text-[9px] text-slate-400 font-normal">kg</span></div>
                    <div className="text-[9px] font-mono uppercase text-slate-400">Peso</div>
                  </div>

                  <div className="bg-slate-50 rounded-xl p-1.5 border border-slate-100">
                    <div className="font-mono text-xs font-bold text-slate-800">
                      {a.producao > 0 ? `${a.producao} L` : '—'}
                    </div>
                    <div className="text-[9px] font-mono uppercase text-slate-400">Prod/dia</div>
                  </div>

                  <div className="bg-slate-50 rounded-xl p-1.5 border border-slate-100">
                    <div className={cn(
                      "font-mono text-xs font-bold",
                      a.ecc && a.ecc < 2.5 ? "text-amber-600" : "text-emerald-700"
                    )}>
                      {a.ecc || '—'}
                    </div>
                    <div className="text-[9px] font-mono uppercase text-slate-400">ECC</div>
                  </div>
                </div>

                {/* Card Action Hint */}
                <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 font-medium group-hover:text-emerald-700 transition-colors">
                  <span>Ver ficha e dietas</span>
                  <ChevronRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Modern Compact Table View */
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-mono text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="p-3.5">Brinco</th>
                  <th className="p-3.5">Nome / Identificação</th>
                  <th className="p-3.5">Lote</th>
                  <th className="p-3.5">Raça / Aptidão</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Peso (kg)</th>
                  <th className="p-3.5 text-right">Prod (L/d)</th>
                  <th className="p-3.5 text-right">ECC</th>
                  <th className="p-3.5 text-center">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredList.map(a => {
                  const style = statusStyle[a.status] || { bg: 'bg-slate-50 border-slate-200', text: 'text-slate-700', dot: 'bg-slate-400' };
                  const isSelected = selectedAnimalId === a.id;

                  return (
                    <tr 
                      key={a.id}
                      onClick={() => onSelectAnimal(a.id)}
                      className={cn(
                        "hover:bg-slate-50/80 cursor-pointer transition-colors",
                        isSelected && "bg-emerald-50/40"
                      )}
                    >
                      <td className="p-3.5 font-mono font-bold text-emerald-800">#{a.brinco}</td>
                      <td className="p-3.5 font-bold text-slate-900">{a.nome || '—'}</td>
                      <td className="p-3.5 font-mono text-slate-500">{a.lote || '—'}</td>
                      <td className="p-3.5 text-slate-600">{a.raca} <span className="text-[10px] font-mono text-slate-400 uppercase">({a.tipo})</span></td>
                      <td className="p-3.5">
                        <span className={cn(
                          "px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border inline-flex items-center gap-1",
                          style.bg, style.text
                        )}>
                          <span className={cn("w-1.5 h-1.5 rounded-full", style.dot)}></span>
                          {statusLabel[a.status] || a.status}
                        </span>
                      </td>
                      <td className="p-3.5 text-right font-mono font-medium">{a.peso}</td>
                      <td className="p-3.5 text-right font-mono font-bold text-emerald-700">
                        {a.producao > 0 ? `${a.producao} L` : '—'}
                      </td>
                      <td className="p-3.5 text-right font-mono font-semibold">
                        <span className={cn(a.ecc && a.ecc < 2.5 ? "text-amber-600" : "text-slate-800")}>
                          {a.ecc || '—'}
                        </span>
                      </td>
                      <td className="p-3.5 text-center">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectAnimal(a.id);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-100 hover:text-emerald-800 text-slate-700 font-medium text-[11px] transition-colors"
                        >
                          Abrir Ficha
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal for Managing Lotes */}
      {showLoteModal && (
        <div 
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[200] flex items-center justify-center p-4 animate-in fade-in"
          onClick={() => setShowLoteModal(false)}
        >
          <div 
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-6 animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                <Layers size={18} className="text-emerald-600" />
                Gestão de Lotes / Grupos
              </h3>
              <button 
                onClick={() => setShowLoteModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            {/* Input to add new lote */}
            <div className="flex gap-2 mb-4">
              <input 
                type="text" 
                placeholder="Ex: Lote Alta Produção, Piquete 3..." 
                className="flex-1 px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs sm:text-sm bg-slate-50 focus:bg-white outline-none focus:border-emerald-600"
                value={novoLoteNome}
                onChange={(e) => setNovoLoteNome(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && novoLoteNome.trim()) {
                    onAddLote(novoLoteNome.trim());
                    setNovoLoteNome('');
                  }
                }}
              />
              <button 
                onClick={() => {
                  if (novoLoteNome.trim()) {
                    onAddLote(novoLoteNome.trim());
                    setNovoLoteNome('');
                  }
                }}
                disabled={!novoLoteNome.trim()}
                className="bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white px-4 py-2.5 rounded-xl font-bold text-xs transition-colors"
              >
                Adicionar
              </button>
            </div>

            {/* List of existing lotes */}
            <div className="space-y-2 max-h-64 overflow-y-auto">
              <div className="text-[11px] font-mono uppercase text-slate-400 font-bold mb-1">
                Lotes Cadastrados ({lotes.length})
              </div>
              {lotes.length === 0 ? (
                <div className="text-center py-6 text-xs text-slate-400 italic">
                  Nenhum lote criado ainda. Crie grupos para organizar seu rebanho.
                </div>
              ) : (
                lotes.map(l => (
                  <div 
                    key={l.id} 
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/80 hover:bg-slate-100/70 transition-colors"
                  >
                    <div>
                      <div className="font-bold text-xs text-slate-800">{l.nome}</div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {loteCount(l.nome)} {loteCount(l.nome) === 1 ? 'animal' : 'animais'}
                      </div>
                    </div>
                    <button 
                      onClick={() => onDeleteLote(l.id)} 
                      className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                      title="Excluir Lote"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="mt-6 pt-3 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setShowLoteModal(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
