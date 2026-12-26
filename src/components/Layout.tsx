import React, { useState, useEffect, useRef } from 'react';
import { cn } from '../lib/utils';
import { User } from 'firebase/auth';
import { signOut } from '../lib/firebase';
import { LOCAL_MODE_KEY } from '../lib/localDb';
import { Animal } from '../types';
import { 
  Users, 
  FileText, 
  Camera, 
  Milk, 
  Flame, 
  BarChart3, 
  Wheat, 
  Search, 
  Plus, 
  LogOut, 
  User as UserIcon, 
  Sparkles, 
  Bell, 
  ChevronDown, 
  CheckCircle2, 
  AlertTriangle, 
  X, 
  ArrowRight, 
  Activity,
  Layers
} from 'lucide-react';

interface LayoutProps {
  children: React.ReactNode;
  activePanel: string;
  setActivePanel: (panel: string) => void;
  rebanhoCount?: number;
  rebanho?: Animal[];
  selectedAnimalId?: string | null;
  onSelectAnimal?: (id: string) => void;
  onAddAnimal?: () => void;
  user?: User | null;
}

export default function Layout({ 
  children, 
  activePanel, 
  setActivePanel, 
  rebanho = [], 
  selectedAnimalId,
  onSelectAnimal,
  onAddAnimal,
  user 
}: LayoutProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [animalPickerOpen, setAnimalPickerOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Keyboard shortcut Ctrl+K / Cmd+K for quick search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setSearchOpen(prev => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setAlertsOpen(false);
        setAnimalPickerOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (searchOpen && searchInputRef.current) {
      setTimeout(() => searchInputRef.current?.focus(), 50);
    }
  }, [searchOpen]);

  // Calculations for quick dynamic KPIs
  const lactandoCount = rebanho.filter(a => a.status === 'lactando').length;
  const prenheCount = rebanho.filter(a => a.status === 'prenhe').length;
  const prodTotal = rebanho.filter(a => a.tipo === 'leite').reduce((acc, a) => acc + (a.producao || 0), 0);
  const prodMedia = lactandoCount > 0 ? (prodTotal / lactandoCount).toFixed(1) : '0.0';

  // Alerts: Vaccines due in 7 days or ECC < 2.5
  const hoje = new Date();
  const proximaSemana = new Date();
  proximaSemana.setDate(hoje.getDate() + 7);

  const animaisVacinando = rebanho.filter(a => {
    return (a.eventos || []).some(e => {
      if (e.tipo === 'vacinacao' && e.dados?.reforco) {
        const dataReforco = new Date(e.dados.reforco);
        return dataReforco >= hoje && dataReforco <= proximaSemana;
      }
      return false;
    });
  });

  const animaisEccCritico = rebanho.filter(a => a.ecc && a.ecc < 2.5);
  const totalAlertas = animaisVacinando.length + animaisEccCritico.length;

  const shortLabels: Record<string,string> = { rebanho:'Rebanho', ficha:'Ficha', ecc:'ECC IA', 'arracoa-leite':'Leite', 'arracoa-corte':'Corte', relatorio:'Relatórios', alimentos:'Alimentos' };
  const tabs = [
    { id: 'rebanho', label: 'Rebanho', icon: Users, badge: rebanho.length ? String(rebanho.length) : null },
    { id: 'ficha', label: 'Ficha Individual', icon: FileText },
    { id: 'ecc', label: 'ECC por IA', icon: Camera, hasAi: true },
    { id: 'arracoa-leite', label: 'Dieta Leite', icon: Milk },
    { id: 'arracoa-corte', label: 'Dieta Corte', icon: Flame },
    { id: 'relatorio', label: 'Relatórios', icon: BarChart3 },
    { id: 'alimentos', label: 'Alimentos', icon: Wheat },
  ];

  const selectedAnimal = rebanho.find(a => a.id === selectedAnimalId);

  // Filtered search animals
  const filteredSearch = rebanho.filter(a => {
    if (!searchTerm) return false;
    const term = searchTerm.toLowerCase();
    return (
      a.brinco.toLowerCase().includes(term) ||
      (a.nome && a.nome.toLowerCase().includes(term)) ||
      (a.raca && a.raca.toLowerCase().includes(term)) ||
      (a.lote && a.lote.toLowerCase().includes(term))
    );
  }).slice(0, 6);

  const handleSelectFromSearch = (animalId: string, targetTab: string = 'ficha') => {
    if (onSelectAnimal) {
      onSelectAnimal(animalId);
    }
    setActivePanel(targetTab);
    setSearchOpen(false);
    setSearchTerm('');
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800 font-sans flex flex-col selection:bg-emerald-500 selection:text-white">
      {/* Modern Top Header */}
      <header className="sticky top-0 z-[150] bg-gradient-to-r from-emerald-950 via-[#0d2a1b] to-slate-900 border-b border-emerald-800/40 text-white shadow-lg no-print">
        <div className="max-w-[1500px] mx-auto px-3.5 sm:px-6 py-2.5 flex items-center justify-between gap-3">
          
          {/* Brand & Logo */}
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setActivePanel('rebanho')}
              className="flex items-center gap-3 group text-left transition-transform active:scale-95"
            >
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 via-emerald-500 to-amber-400 p-[2px] shadow-md shadow-emerald-950/40">
                <div className="w-full h-full bg-emerald-950 rounded-[10px] flex items-center justify-center text-xl">
                  🐄
                </div>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-[1.15rem] tracking-tight text-white group-hover:text-emerald-300 transition-colors">
                    NutriRumin
                  </span>
                  <span className="bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 font-mono text-[0.65rem] font-black px-1.5 py-0.5 rounded shadow-sm uppercase tracking-wider">
                    PRO
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[0.68rem] text-emerald-300/70 font-mono">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse inline-block"></span>
                  <span className="hidden sm:inline">Gestão Zootécnica de Precisão</span>
                  <span className="sm:hidden">Sincronizado</span>
                </div>
              </div>
            </button>
          </div>

          {/* Quick Search Trigger & KPI Indicators */}
          <div className="hidden lg:flex items-center gap-3 flex-1 max-w-xl mx-4">
            <button
              onClick={() => setSearchOpen(true)}
              className="w-full bg-emerald-900/40 hover:bg-emerald-900/70 border border-emerald-700/40 hover:border-emerald-500/60 rounded-xl px-3.5 py-1.5 text-xs text-emerald-200/80 flex items-center justify-between transition-all shadow-inner group"
            >
              <div className="flex items-center gap-2.5">
                <Search size={14} className="text-emerald-400 group-hover:text-emerald-300 transition-colors" />
                <span className="text-slate-300">Buscar brinco, nome ou lote...</span>
              </div>
              <kbd className="hidden sm:inline-flex items-center gap-0.5 bg-emerald-950/80 border border-emerald-700/60 text-emerald-300/80 px-1.5 py-0.5 rounded text-[10px] font-mono">
                ⌘K
              </kbd>
            </button>
          </div>

          {/* Quick Actions & User Profile */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Mobile Search Button */}
            <button
              onClick={() => setSearchOpen(true)}
              className="lg:hidden p-2 rounded-lg bg-emerald-900/40 text-emerald-200 hover:text-white hover:bg-emerald-800/60 transition-colors"
              title="Buscar Animal"
            >
              <Search size={18} />
            </button>

            {/* Quick Add Animal Button */}
            {onAddAnimal && (
              <button
                id="header-btn-novo-animal"
                onClick={onAddAnimal}
                className="bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-medium text-xs sm:text-[0.8rem] px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl flex items-center gap-1.5 shadow-md shadow-emerald-950/30 transition-all active:scale-95"
              >
                <Plus size={15} className="stroke-[2.5]" />
                <span className="hidden sm:inline">Novo Animal</span>
                <span className="sm:hidden">Animal</span>
              </button>
            )}

            {/* Notifications / Alerts Pill */}
            <div className="relative">
              <button
                onClick={() => setAlertsOpen(!alertsOpen)}
                className={cn(
                  "p-2 rounded-xl text-xs flex items-center gap-1.5 transition-all relative border",
                  totalAlertas > 0 
                    ? "bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20" 
                    : "bg-emerald-900/40 border-emerald-800/40 text-emerald-300/70 hover:bg-emerald-900/70 hover:text-white"
                )}
                title="Alertas do Rebanho"
              >
                <Bell size={16} />
                {totalAlertas > 0 && (
                  <span className="w-4 h-4 bg-amber-500 text-slate-950 text-[10px] font-bold rounded-full flex items-center justify-center font-mono">
                    {totalAlertas}
                  </span>
                )}
              </button>

              {/* Alerts Dropdown */}
              {alertsOpen && (
                <div className="absolute right-0 mt-2 w-[min(20rem,calc(100vw-2rem))] bg-white text-slate-800 rounded-2xl shadow-2xl border border-slate-200 p-4 z-[200] animate-in fade-in zoom-in-95">
                  <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-100">
                    <div className="font-bold text-xs uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <AlertTriangle size={14} className="text-amber-500" />
                      Alertas de Manejo ({totalAlertas})
                    </div>
                    <button onClick={() => setAlertsOpen(false)} className="text-slate-400 hover:text-slate-600">
                      <X size={14} />
                    </button>
                  </div>

                  {totalAlertas === 0 ? (
                    <div className="text-center py-4 text-slate-500 text-xs flex flex-col items-center gap-1.5">
                      <CheckCircle2 size={24} className="text-emerald-500" />
                      <span>Nenhum alerta pendente no rebanho!</span>
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                      {animaisEccCritico.map(a => (
                        <div 
                          key={a.id} 
                          onClick={() => {
                            if (onSelectAnimal) onSelectAnimal(a.id);
                            setActivePanel('arracoa-leite');
                            setAlertsOpen(false);
                          }}
                          className="p-2.5 bg-amber-50 hover:bg-amber-100/80 border border-amber-200/80 rounded-xl cursor-pointer transition-colors"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-amber-900 font-mono">#{a.brinco} {a.nome}</span>
                            <span className="bg-amber-200 text-amber-900 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold">ECC {a.ecc}</span>
                          </div>
                          <p className="text-[11px] text-amber-800 mt-0.5">ECC abaixo de 2.5 — Reajuste nutricional recomendado</p>
                        </div>
                      ))}

                      {animaisVacinando.map(a => (
                        <div 
                          key={a.id} 
                          onClick={() => {
                            if (onSelectAnimal) onSelectAnimal(a.id);
                            setActivePanel('ficha');
                            setAlertsOpen(false);
                          }}
                          className="p-2.5 bg-blue-50 hover:bg-blue-100/80 border border-blue-200/80 rounded-xl cursor-pointer transition-colors"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-blue-900 font-mono">#{a.brinco} {a.nome}</span>
                            <span className="bg-blue-200 text-blue-900 px-1.5 py-0.5 rounded text-[10px] font-bold">Vacina</span>
                          </div>
                          <p className="text-[11px] text-blue-800 mt-0.5">Reforço vacinal vencendo nos próximos 7 dias</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* User Profile */}
            {user && (
              <div className="flex items-center gap-2 pl-2 border-l border-emerald-800/40">
                {user.photoURL ? (
                  <img 
                    src={user.photoURL} 
                    className="w-8 h-8 rounded-full border border-emerald-400/40 object-cover" 
                    alt="Avatar" 
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-emerald-900/60 border border-emerald-700/50 flex items-center justify-center text-emerald-200">
                    <UserIcon size={16} />
                  </div>
                )}
                <button 
                  onClick={() => { try { localStorage.removeItem(LOCAL_MODE_KEY); } catch {} signOut(); window.location.reload(); }}
                  className="p-1.5 text-emerald-300/60 hover:text-red-400 transition-colors rounded-lg hover:bg-emerald-900/40"
                  title="Encerrar Sessão"
                >
                  <LogOut size={16} />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Modern Dynamic Navigation Bar */}
        <nav className="hidden sm:block bg-emerald-950/80 backdrop-blur border-t border-emerald-900/50 px-2 sm:px-6">
          <div className="max-w-[1500px] mx-auto flex items-center justify-between overflow-x-auto scrollbar-hide py-1">
            <div className="flex items-center gap-1 sm:gap-1.5 py-0.5">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activePanel === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActivePanel(tab.id)}
                    className={cn(
                      "flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all duration-200",
                      isActive
                        ? "bg-white text-emerald-950 shadow-sm font-bold scale-[1.02]"
                        : "text-emerald-100/70 hover:text-white hover:bg-emerald-900/50"
                    )}
                  >
                    <Icon size={15} className={cn(isActive ? "text-emerald-700" : "text-emerald-400/80")} />
                    <span>{tab.label}</span>
                    {tab.badge && (
                      <span className={cn(
                        "ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-mono",
                        isActive ? "bg-emerald-100 text-emerald-900 font-bold" : "bg-emerald-900/80 text-emerald-200"
                      )}>
                        {tab.badge}
                      </span>
                    )}
                    {tab.hasAi && (
                      <span className="bg-amber-400/20 border border-amber-400/40 text-amber-300 text-[9px] font-mono px-1 py-0.2 rounded font-bold">
                        IA
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Quick Mini KPI Strip for Desktop */}
            <div className="hidden xl:flex items-center gap-3 pl-4 border-l border-emerald-900/60 font-mono text-[11px] text-emerald-200/80">
              <span className="flex items-center gap-1">
                <span className="text-emerald-400 font-bold">{rebanho.length}</span> cab.
              </span>
              <span>·</span>
              <span className="flex items-center gap-1">
                <span className="text-emerald-400 font-bold">{lactandoCount}</span> lactantes
              </span>
              <span>·</span>
              <span className="flex items-center gap-1">
                <span className="text-amber-300 font-bold">{prodMedia} L</span> méd/vaca
              </span>
            </div>
          </div>
        </nav>
      </header>

      {/* Persistent Dynamic Animal Context Bar (Active on Ficha, Dieta, ECC) */}
      {selectedAnimal && (activePanel === 'ficha' || activePanel === 'arracoa-leite' || activePanel === 'arracoa-corte' || activePanel === 'ecc') && (
        <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-2 shadow-sm sticky top-[64px] sm:top-[90px] z-[100] no-print">
          <div className="max-w-[1500px] mx-auto flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <span className="text-xs text-slate-400 uppercase font-mono font-semibold hidden md:inline">Animal em foco:</span>
              <div className="relative">
                <button
                  onClick={() => setAnimalPickerOpen(!animalPickerOpen)}
                  className="flex items-center gap-2 bg-slate-100 hover:bg-slate-200/80 border border-slate-200 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-800 transition-colors"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  <span className="font-mono text-emerald-800 font-bold">#{selectedAnimal.brinco}</span>
                  <span>{selectedAnimal.nome || 'Sem nome'}</span>
                  <span className="text-slate-400 font-normal">({selectedAnimal.raca || selectedAnimal.tipo})</span>
                  <ChevronDown size={14} className="text-slate-500 ml-1" />
                </button>

                {/* Dropdown to pick another animal instantly */}
                {animalPickerOpen && (
                  <div className="absolute left-0 mt-1 w-[min(18rem,calc(100vw-2rem))] bg-white rounded-xl shadow-xl border border-slate-200 p-2 z-[250] max-h-64 overflow-y-auto">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 py-1">
                      Alternar Animal do Rebanho
                    </div>
                    {rebanho.map(a => (
                      <button
                        key={a.id}
                        onClick={() => {
                          if (onSelectAnimal) onSelectAnimal(a.id);
                          setAnimalPickerOpen(false);
                        }}
                        className={cn(
                          "w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between hover:bg-slate-100 transition-colors",
                          a.id === selectedAnimal.id && "bg-emerald-50 text-emerald-900 font-bold"
                        )}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-emerald-700">#{a.brinco}</span>
                          <span>{a.nome || 'Sem nome'}</span>
                        </div>
                        <span className="text-[10px] text-slate-400 uppercase font-mono">{a.status}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Quick animal specs badges */}
              <div className="hidden sm:flex items-center gap-2 text-xs font-mono text-slate-600">
                <span className="bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                  {selectedAnimal.peso} kg
                </span>
                <span className="bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                  ECC: <strong className={cn(selectedAnimal.ecc < 2.5 ? "text-amber-600" : "text-emerald-700")}>{selectedAnimal.ecc}</strong>
                </span>
                {selectedAnimal.producao > 0 && (
                  <span className="bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded-md border border-emerald-200 font-bold">
                    {selectedAnimal.producao} L/d
                  </span>
                )}
              </div>
            </div>

            {/* Quick Context Tab Switchers */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setActivePanel('ficha')}
                className={cn(
                  "px-2.5 py-1 rounded-lg text-xs font-medium transition-colors",
                  activePanel === 'ficha' ? "bg-emerald-100 text-emerald-900 font-bold" : "text-slate-600 hover:bg-slate-100"
                )}
              >
                Ficha
              </button>
              <button
                onClick={() => setActivePanel('arracoa-leite')}
                className={cn(
                  "px-2.5 py-1 rounded-lg text-xs font-medium transition-colors",
                  activePanel === 'arracoa-leite' ? "bg-emerald-100 text-emerald-900 font-bold" : "text-slate-600 hover:bg-slate-100"
                )}
              >
                Dieta Leite
              </button>
              <button
                onClick={() => setActivePanel('ecc')}
                className={cn(
                  "px-2.5 py-1 rounded-lg text-xs font-medium transition-colors",
                  activePanel === 'ecc' ? "bg-emerald-100 text-emerald-900 font-bold" : "text-slate-600 hover:bg-slate-100"
                )}
              >
                Câmera ECC
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content View */}
      <main className="max-w-[1500px] w-full mx-auto px-3.5 sm:px-6 pt-4 pb-24 sm:py-7 flex-1 print-content">
        {children}
      </main>

      {/* Modern Footer */}
      <footer className="hidden sm:block bg-slate-900 border-t border-slate-800 text-slate-400 py-6 px-4 text-xs font-mono mt-auto no-print">
        <div className="max-w-[1500px] mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-bold text-white tracking-wide">NutriRumin Pro</span>
            <span>·</span>
            <span>Pecuária de Precisão & Balanceamento Nutricional</span>
          </div>
          <div className="text-slate-500 text-[11px] text-center md:text-right">
            Modelos de Cálculo: NRC/NASEM 2021 · BR-CORTE 3.0 · CQBAL 4.0
          </div>
        </div>
      </footer>


      {/* Navegação inferior (celular) */}
      <nav className="mobile-bottom-nav sm:hidden fixed bottom-0 inset-x-0 z-[140] bg-emerald-950/95 backdrop-blur border-t border-emerald-800/60 no-print">
        <div className="flex overflow-x-auto scrollbar-hide">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activePanel === tab.id;
            return (
              <button key={tab.id} onClick={() => setActivePanel(tab.id)}
                className={cn("flex-1 min-w-[54px] flex flex-col items-center justify-center gap-0.5 py-2 px-1 text-[10px] font-semibold relative",
                  isActive ? "text-white" : "text-emerald-100/60")}>
                {isActive && <span className="absolute top-0 inset-x-3 h-0.5 rounded-full bg-amber-400" />}
                <span className="relative">
                  <Icon size={21} className={isActive ? "text-amber-300" : ""} />
                  {tab.badge && <span className="absolute -top-1.5 -right-3 bg-amber-400 text-slate-950 text-[9px] font-bold rounded-full px-1 font-mono">{tab.badge}</span>}
                </span>
                <span className="whitespace-nowrap">{shortLabels[tab.id] || tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Global Quick Search Modal (Cmd+K / Ctrl+K) */}
      {searchOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[300] flex items-start justify-center pt-4 sm:pt-20 p-2.5 sm:p-4 animate-in fade-in"
          onClick={() => setSearchOpen(false)}
        >
          <div 
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-150 max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-3 sm:p-3.5 border-b border-slate-100 flex items-center gap-2.5">
              <Search size={18} className="text-emerald-600 shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Digite o brinco, nome ou raça..."
                className="w-full text-sm sm:text-base outline-none text-slate-800 placeholder-slate-400 min-h-[40px]"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <button 
                onClick={() => setSearchOpen(false)}
                className="w-10 h-10 flex items-center justify-center text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 active:scale-95 transition-all text-lg shrink-0 cursor-pointer"
                aria-label="Fechar busca"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-2 overflow-y-auto flex-1">
              {!searchTerm ? (
                <div className="p-4 text-center text-xs sm:text-sm text-slate-400">
                  Digite para buscar em todo o rebanho ({rebanho.length} animais cadastrados)
                </div>
              ) : filteredSearch.length === 0 ? (
                <div className="p-6 text-center text-xs sm:text-sm text-slate-500">
                  Nenhum animal encontrado com "{searchTerm}".
                </div>
              ) : (
                filteredSearch.map(a => (
                  <div
                    key={a.id}
                    className="p-3 rounded-xl hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-100/60 last:border-0"
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-emerald-700 text-sm">#{a.brinco}</span>
                        <span className="font-semibold text-slate-800 text-sm">{a.nome || 'Sem nome'}</span>
                        <span className="text-xs text-slate-400">({a.raca || a.tipo})</span>
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500 font-mono">
                        <span>Peso: {a.peso}kg</span>
                        <span>·</span>
                        <span>ECC: {a.ecc}</span>
                        {a.producao > 0 && <span>· Prod: {a.producao}L/d</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <button
                        onClick={() => handleSelectFromSearch(a.id, 'ficha')}
                        className="min-h-[38px] px-3 py-1.5 bg-slate-100 hover:bg-emerald-100 hover:text-emerald-800 text-slate-700 rounded-xl text-xs font-semibold transition-all active:scale-95 cursor-pointer"
                      >
                        Ficha
                      </button>
                      <button
                        onClick={() => handleSelectFromSearch(a.id, 'arracoa-leite')}
                        className="min-h-[38px] px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold transition-all active:scale-95 cursor-pointer shadow-xs"
                      >
                        Dieta
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
            
            <div className="p-2.5 sm:p-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 font-mono">
              <span>Busca rápida</span>
              <span>ESC para fechar</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
