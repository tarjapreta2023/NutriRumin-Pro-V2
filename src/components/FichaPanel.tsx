import React, { useState } from 'react';
import { Animal, Event } from '../types';
import { cn } from '../lib/utils';
import { calcIdade, fmtData, calcIP, calcAnestro, calcGMD } from '../lib/calculations';
import { Edit2, Trash2, Plus, ArrowRight, Camera, Wheat, Printer, Share2, Upload, X, FileText } from 'lucide-react';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { updateRecord } from '../lib/localDb';
import { auth, storage } from '../lib/firebase';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface FichaPanelProps {
  animal: Animal | null;
  onAddEvent: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onDeleteEvent: (eventId: string) => void;
  onNavigateToDiet: () => void;
  onNavigateToECC: () => void;
}

export default function FichaPanel({ animal, onAddEvent, onEdit, onDelete, onDeleteEvent, onNavigateToDiet, onNavigateToECC }: FichaPanelProps) {
  const [activeTab, setActiveTab] = useState('resumo');

  if (!animal) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center shadow-sm max-w-lg mx-auto mt-6">
        <div className="w-14 h-14 bg-emerald-50 text-emerald-700 rounded-2xl flex items-center justify-center mx-auto mb-3 text-2xl">
          📋
        </div>
        <h3 className="font-bold text-base text-slate-800">Nenhum animal selecionado</h3>
        <p className="text-slate-500 text-xs mt-1">
          Selecione um animal no painel <strong>Rebanho</strong> ou use a busca rápida (⌘K) no topo para visualizar a ficha individual completa.
        </p>
      </div>
    );
  }

  const statusLabel: any = { lactando: 'Lactação', seca: 'Período Seco', prenhe: 'Prenhe', recria: 'Recria', descarte: 'Descarte', engorda: 'Engorda', terminacao: 'Terminação', cria: 'Cria' };
  const statusColor: any = { lactando: '#10b981', seca: '#f59e0b', prenhe: '#3b82f6', recria: '#8b5cf6', descarte: '#f43f5e', engorda: '#f97316', terminacao: '#ef4444', cria: '#06b6d4' };

  const exportAnimalPDF = () => {
    if (!animal) return;
    const doc = new jsPDF();
    doc.text(`Ficha Individual: ${animal.nome || 'Animal'} (#${animal.brinco})`, 14, 15);
    
    const historyData = animal.eventos.map(e => [
      new Date(e.data).toLocaleDateString('pt-BR'),
      e.tipo,
      e.obs || '—'
    ]);

    autoTable(doc, {
      head: [['Data', 'Tipo', 'Observações']],
      body: historyData,
      startY: 25,
    });
    
    doc.save(`ficha_${animal.brinco}.pdf`);
  };

  const shareWhatsApp = () => {
    if (!animal) return;
    const text = `*FICHA INDIVIDUAL - NUTRI RUMIN PRO*\n` +
      `🐄 *${animal.nome || 'Animal'} (#${animal.brinco})*\n` +
      `• Raça: ${animal.raca}\n` +
      `• Status: ${animal.status.toUpperCase()}\n` +
      `• Peso: ${animal.peso} kg\n` +
      `• ECC: ${animal.ecc}\n` +
      (animal.producao ? `• Produção: ${animal.producao} L/dia\n` : '') +
      `• Partos: ${animal.partos}\n` +
      (animal.lote ? `• Lote: ${animal.lote}\n` : '') +
      `\n_Gerado via NutriRumin Pro_`;
    
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
  };

  const fileToDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  const handleUploadECCImage = async (file: File) => {
    if (!animal) return;
    try {
      let url: string;
      if (auth.currentUser) {
        const storageRef = ref(storage, `users/${auth.currentUser.uid}/ecc/${animal.id}/${Date.now()}_${file.name}`);
        await uploadBytes(storageRef, file);
        url = await getDownloadURL(storageRef);
      } else {
        // Banco local: a foto fica salva no próprio aparelho.
        url = await fileToDataUrl(file);
      }
      await updateRecord('animals', animal.id, { imagensECC: [...(animal.imagensECC || []), url] }, animal);
    } catch (error) {
      console.error("Erro ao subir imagem:", error);
    }
  };

  const handleUploadProfilePhoto = async (file: File) => {
    if (!animal) return;
    try {
      let url: string;
      if (auth.currentUser) {
        const storageRef = ref(storage, `users/${auth.currentUser.uid}/profile/${animal.id}/${Date.now()}_${file.name}`);
        await uploadBytes(storageRef, file);
        url = await getDownloadURL(storageRef);
      } else {
        url = await fileToDataUrl(file);
      }
      await updateRecord('animals', animal.id, { fotoUrl: url }, animal);
    } catch (error) {
      console.error("Erro ao subir foto:", error);
    }
  };

  return (
    <div className="animate-in fade-in duration-200 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
          <span>Ficha Individual do Animal</span>
        </h1>
        <p className="text-slate-500 text-xs sm:text-sm mt-0.5">
          Histórico genealógico, desempenho reprodutivo, biometria e dietas
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm">
        {/* Animal Hero Banner */}
        <div className="bg-gradient-to-r from-emerald-950 via-emerald-900 to-slate-900 p-6 sm:p-8 text-white flex flex-col md:flex-row items-center gap-6">
          <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-tr from-emerald-700 to-amber-400 p-[3px] shadow-xl shrink-0 overflow-hidden group">
            <div className="w-full h-full bg-slate-900 rounded-[13px] flex items-center justify-center text-4xl overflow-hidden">
              {animal.fotoUrl ? (
                <img src={animal.fotoUrl} alt={animal.nome} className="w-full h-full object-cover" />
              ) : (
                animal.tipo === 'leite' ? '🐄' : '🥩'
              )}
            </div>
            <label className="absolute inset-0 flex items-center justify-center bg-black/60 opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity rounded-2xl">
              <Camera size={22} className="text-white" />
              <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files && handleUploadProfilePhoto(e.target.files[0])} />
            </label>
          </div>

          <div className="flex-1 text-center md:text-left">
            <div className="flex items-center gap-2 justify-center md:justify-start">
              <span className="font-mono text-xs font-black bg-amber-400 text-slate-950 px-2 py-0.5 rounded shadow-sm">
                #{animal.brinco}
              </span>
              {animal.lote && (
                <span className="text-xs font-mono text-emerald-200 bg-emerald-900/80 border border-emerald-700/60 px-2 py-0.5 rounded">
                  Lote: {animal.lote}
                </span>
              )}
            </div>

            <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
              {animal.nome || 'Sem nome cadastrado'}
            </h2>
            <p className="font-mono text-xs text-emerald-200/80 mt-1">
              {animal.raca} · Aptidão: <span className="uppercase">{animal.tipo}</span> · Nasc: {fmtData(animal.nasc)} ({calcIdade(animal.nasc)})
            </p>

            <div className="flex gap-2 mt-3 flex-wrap justify-center md:justify-start">
              <span 
                className="px-3 py-1 rounded-full text-xs font-bold font-mono border"
                style={{ backgroundColor: statusColor[animal.status] + '20', borderColor: statusColor[animal.status] + '50', color: statusColor[animal.status] }}
              >
                ● {statusLabel[animal.status]}
              </span>
              {animal.partos > 0 && (
                <span className="bg-white/10 text-emerald-200 border border-white/15 px-3 py-1 rounded-full text-xs font-bold font-mono">
                  🐄 {animal.partos} {animal.partos === 1 ? 'parto' : 'partos'}
                </span>
              )}
              <span className="bg-white/10 text-emerald-200 border border-white/15 px-3 py-1 rounded-full text-xs font-bold font-mono">
                ECC: {animal.ecc}
              </span>
              {animal.producao > 0 && (
                <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-3 py-1 rounded-full text-xs font-bold font-mono">
                  {animal.producao} L/dia
                </span>
              )}
            </div>
          </div>

          {/* Quick Actions Panel */}
          <div className="flex flex-col gap-2 items-center md:items-end no-print w-full md:w-auto">
            <button 
              onClick={onAddEvent} 
              className="w-full md:w-auto bg-amber-400 hover:bg-amber-300 text-slate-950 px-4 py-2.5 rounded-xl font-mono text-xs font-bold flex items-center justify-center gap-2 shadow-md transition-all active:scale-95"
            >
              <Plus size={15} className="stroke-[2.5]" />
              <span>Registrar Evento</span>
            </button>
            <div className="flex gap-1.5 flex-wrap justify-center">
              <button 
                onClick={exportAnimalPDF} 
                className="bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-xl font-mono text-xs font-medium flex items-center gap-1.5 transition-colors"
                title="Exportar PDF"
              >
                <FileText size={14} /> PDF
              </button>
              <button 
                onClick={() => { window.focus(); setTimeout(() => window.print(), 100); }} 
                className="bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-xl font-mono text-xs font-medium flex items-center gap-1.5 transition-colors"
                title="Imprimir"
              >
                <Printer size={14} /> Imprimir
              </button>
              <button 
                onClick={shareWhatsApp} 
                className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-xl font-mono text-xs font-medium flex items-center gap-1.5 transition-colors"
                title="WhatsApp"
              >
                <Share2 size={14} /> Zap
              </button>
              <button 
                onClick={onEdit} 
                className="bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-xl font-mono text-xs font-medium flex items-center gap-1.5 transition-colors"
              >
                <Edit2 size={14} /> Editar
              </button>
              <button 
                onClick={onDelete} 
                className="bg-rose-500/20 hover:bg-rose-500/40 text-rose-300 border border-rose-500/30 px-3 py-1.5 rounded-xl font-mono text-xs font-medium flex items-center gap-1.5 transition-colors"
              >
                <Trash2 size={14} /> Excluir
              </button>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="p-4 sm:p-7">
          <div className="flex bg-slate-100 p-1.5 rounded-2xl mb-6 overflow-x-auto scrollbar-hide gap-1 border border-slate-200">
            {[
              { id: 'resumo', label: 'Resumo Geral' },
              { id: 'producao', label: 'Produção' },
              { id: 'reproducao', label: 'Reprodução' },
              { id: 'saude', label: 'Saúde & Vacinas' },
              { id: 'historico', label: 'Histórico Completo' },
              { id: 'nutricao', label: 'Nutrição & Dietas' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "flex-1 px-3 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap text-center",
                  activeTab === tab.id 
                    ? "bg-white text-emerald-900 shadow-sm font-bold scale-[1.01]" 
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="animate-in fade-in duration-200">
            {activeTab === 'resumo' && <ResumoTab animal={animal} onNavigateToECC={onNavigateToECC} />}
            {activeTab === 'producao' && <ProducaoTab animal={animal} onAddEvent={onAddEvent} />}
            {activeTab === 'reproducao' && <ReproducaoTab animal={animal} onAddEvent={onAddEvent} />}
            {activeTab === 'saude' && <SaudeTab animal={animal} onAddEvent={onAddEvent} onDeleteEvent={onDeleteEvent} />}
            {activeTab === 'historico' && <HistoricoTab animal={animal} onDeleteEvent={onDeleteEvent} />}
            {activeTab === 'nutricao' && <NutricaoTab animal={animal} onNavigateToDiet={onNavigateToDiet} onNavigateToECC={onNavigateToECC} onUploadImage={handleUploadECCImage} />}
          </div>
        </div>
      </div>
    </div>
  );
}

function ResumoTab({ animal, onNavigateToECC }: { animal: Animal, onNavigateToECC: () => void }) {
  const ip = calcIP(animal);
  const lastEccEvent = [...animal.eventos]
    .filter(e => e.tipo === 'ecc')
    .sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime())[0];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      <div>
        <div className="flex items-center gap-2.5 mb-3 uppercase font-mono text-[0.72rem] font-bold text-[#8b6347] tracking-wider after:content-[''] after:flex-1 after:h-[1px] after:bg-[#d4c9b0]">
          Dados Cadastrais
        </div>
        <table className="w-full text-[0.83rem]">
          <tbody>
            <Row label="BRINCO" val={`#${animal.brinco}`} />
            <Row label="RAÇA" val={animal.raca} />
            <Row label="NASCIMENTO" val={`${fmtData(animal.nasc)} (${calcIdade(animal.nasc)})`} />
            <Row label="SEXO" val={animal.sexo} />
            <Row label="LOTE" val={animal.lote || 'Sem Lote'} />
            <Row label="PEDIGREE" val={animal.pedigree || '—'} />
            {animal.obs && <Row label="OBSERVAÇÕES" val={animal.obs} />}
          </tbody>
        </table>
      </div>
      <div>
        <div className="flex items-center gap-2.5 mb-3 uppercase font-mono text-[0.72rem] font-bold text-[#8b6347] tracking-wider after:content-[''] after:flex-1 after:h-[1px] after:bg-[#d4c9b0]">
          Indicadores Atuais
        </div>
        <div className="grid grid-cols-2 gap-3">
          <StatCard val={animal.peso} lbl="Peso (kg)" />
          <StatCard val={calcGMD(animal) ? `${calcGMD(animal)?.toFixed(3)} kg/d` : '—'} lbl="GMD" variant="info" />
          <div className="relative group">
            <StatCard val={animal.ecc} lbl="ECC" variant={animal.ecc < 2.5 || animal.ecc > 3.5 ? 'danger' : animal.ecc === 3 ? 'success' : 'warn'} />
            <button 
              onClick={onNavigateToECC}
              className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center text-white font-mono text-[0.6rem] font-bold cursor-pointer"
            >
              <Camera size={14} className="mr-1" /> AVALIAR NOVO
            </button>
            {lastEccEvent && (
              <div className="absolute -bottom-1 -right-1 bg-[#2d5a27] text-white text-[0.5rem] px-1.5 py-0.5 rounded-full font-mono font-bold shadow-sm">
                {fmtData(lastEccEvent.data)}
              </div>
            )}
          </div>
          {animal.producao > 0 && <StatCard val={animal.producao} lbl="Produção (L/d)" />}
          <StatCard val={animal.partos} lbl="Partos" />
          <StatCard val={animal.eventos.length} lbl="Eventos" variant="info" />
          {ip && <StatCard val={ip} lbl="IEP (dias)" variant="gold" />}
        </div>
      </div>
    </div>
  );
}

function ProducaoTab({ animal, onAddEvent }: { animal: Animal, onAddEvent: () => void }) {
  const prodEvts = animal.eventos.filter(e => e.tipo === 'producao').sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());
  return (
    <div>
      <div className="flex items-center gap-2.5 mb-3 uppercase font-mono text-[0.72rem] font-bold text-[#8b6347] tracking-wider after:content-[''] after:flex-1 after:h-[1px] after:bg-[#d4c9b0]">
        Registros Individuais
      </div>
      {prodEvts.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-[0.83rem]">
            <thead className="bg-[#1a3a0f] text-white">
              <tr>
                <th className="p-2 text-left font-mono text-[0.72rem]">Data</th>
                <th className="p-2 text-left font-mono text-[0.72rem]">Produção (L)</th>
                <th className="p-2 text-left font-mono text-[0.72rem]">Gordura (%)</th>
                <th className="p-2 text-left font-mono text-[0.72rem]">Proteína (%)</th>
                <th className="p-2 text-left font-mono text-[0.72rem]">Responsável</th>
              </tr>
            </thead>
            <tbody>
              {prodEvts.map(e => (
                <tr key={e.id} className="border-b border-[#d4c9b0] hover:bg-[#a8d5a2]/10">
                  <td className="p-2 font-mono">{fmtData(e.data)}</td>
                  <td className="p-2 font-mono font-bold text-[#4a8c42]">{e.dados?.producao}</td>
                  <td className="p-2 font-mono">{e.dados?.gordura}</td>
                  <td className="p-2 font-mono">{e.dados?.proteina}</td>
                  <td className="p-2">{e.resp}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-[#1a5276]/10 border-l-4 border-[#1a5276] p-4 rounded-r-lg text-[0.84rem] font-mono text-[#1a5276]">Nenhum registro de produção.</div>
      )}
      <button onClick={onAddEvent} className="mt-4 bg-[#2d5a27] text-white px-4 py-2 rounded-lg font-mono text-[0.72rem] font-bold flex items-center gap-1.5 hover:bg-[#4a8c42] transition-all">
        <Plus size={14} /> Registrar Produção
      </button>
    </div>
  );
}

function ReproducaoTab({ animal, onAddEvent }: { animal: Animal, onAddEvent: () => void }) {
  const partos = animal.eventos.filter(e => e.tipo === 'parto').sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());
  const coberturas = animal.eventos.filter(e => e.tipo === 'cobertura').sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());
  const diasAnestro = calcAnestro(animal);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      <div>
        <div className="flex items-center gap-2.5 mb-3 uppercase font-mono text-[0.72rem] font-bold text-[#8b6347] tracking-wider after:content-[''] after:flex-1 after:h-[1px] after:bg-[#d4c9b0]">
          Indicadores Reprodutivos
        </div>
        <div className="grid grid-cols-2 gap-3">
          <StatCard val={partos.length} lbl="Total Partos" />
          <StatCard val={coberturas.length} lbl="Coberturas" />
          <StatCard val={calcIP(animal) || '—'} lbl="IEP (dias)" variant="gold" />
          {diasAnestro !== null && (
            <StatCard 
              val={diasAnestro} 
              lbl="Dias Anestro" 
              variant={diasAnestro > 60 ? 'danger' : diasAnestro > 45 ? 'warn' : 'success'} 
            />
          )}
        </div>
      </div>
      <div>
        <div className="flex items-center gap-2.5 mb-3 uppercase font-mono text-[0.72rem] font-bold text-[#8b6347] tracking-wider after:content-[''] after:flex-1 after:h-[1px] after:bg-[#d4c9b0]">
          Último Parto
        </div>
        {partos[0] ? (
          <div className="bg-[#f0ebe0] rounded-lg p-3.5 text-[0.83rem]">
            <div className="font-mono text-[0.72rem] text-[#888] mb-1">{fmtData(partos[0].data)}</div>
            <div><strong>Bezerro:</strong> {partos[0].dados?.bezerro === 'M' ? 'Macho' : 'Fêmea'}, {partos[0].dados?.peso_bezerro} kg</div>
            {partos[0].obs && <div className="mt-1 italic text-[#888]">{partos[0].obs}</div>}
          </div>
        ) : (
          <div className="bg-[#1a5276]/10 border-l-4 border-[#1a5276] p-4 rounded-r-lg text-[0.84rem] font-mono text-[#1a5276]">Nenhum parto registrado.</div>
        )}
      </div>
    </div>
  );
}

function SaudeTab({ animal, onAddEvent, onDeleteEvent }: { animal: Animal, onAddEvent: () => void, onDeleteEvent: (id: string) => void }) {
  const saudeEvts = animal.eventos.filter(e => ['vacinacao', 'tratamento'].includes(e.tipo)).sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());
  return (
    <div>
      <div className="flex items-center gap-2.5 mb-3 uppercase font-mono text-[0.72rem] font-bold text-[#8b6347] tracking-wider after:content-[''] after:flex-1 after:h-[1px] after:bg-[#d4c9b0]">
        Histórico de Saúde
      </div>
      {saudeEvts.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-[0.83rem]">
            <thead className="bg-[#1a3a0f] text-white">
              <tr>
                <th className="p-2 text-left font-mono text-[0.72rem]">Data</th>
                <th className="p-2 text-left font-mono text-[0.72rem]">Tipo</th>
                <th className="p-2 text-left font-mono text-[0.72rem]">Descrição</th>
                <th className="p-2 text-left font-mono text-[0.72rem]">Responsável</th>
                <th className="p-2 text-center font-mono text-[0.72rem]">Ação</th>
              </tr>
            </thead>
            <tbody>
              {saudeEvts.map(e => (
                <tr key={e.id} className="border-b border-[#d4c9b0] hover:bg-[#a8d5a2]/10">
                  <td className="p-2 font-mono">{fmtData(e.data)}</td>
                  <td className="p-2"><span className={cn("px-2 py-0.5 rounded-full text-[0.65rem] font-bold font-mono uppercase", e.tipo === 'vacinacao' ? 'bg-[#27ae60]/15 text-[#27ae60]' : 'bg-[#c0392b]/15 text-[#c0392b]')}>{e.tipo}</span></td>
                  <td className="p-2">{e.dados?.vacina || e.dados?.diagnostico || e.obs}</td>
                  <td className="p-2">{e.resp}</td>
                  <td className="p-2 text-center">
                    <button onClick={() => onDeleteEvent(e.id)} className="text-[#c0392b] hover:text-red-700 p-1 transition-colors">
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-[#1a5276]/10 border-l-4 border-[#1a5276] p-4 rounded-r-lg text-[0.84rem] font-mono text-[#1a5276]">Nenhum registro de saúde.</div>
      )}
    </div>
  );
}

function HistoricoTab({ animal, onDeleteEvent }: { animal: Animal, onDeleteEvent: (id: string) => void }) {
  const evts = [...animal.eventos].sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());
  const icones: any = { parto: '🐄', cobertura: '🐂', prenhe: '🔵', seca: '⏸️', vacinacao: '💉', tratamento: '💊', pesagem: '⚖️', ecc: '📊', producao: '🥛', obs: '📝' };
  return (
    <div className="relative pl-7 border-l-2 border-[#4a8c42]">
      {evts.map(e => (
        <div key={e.id} className="relative mb-5 pb-5 border-b border-dashed border-[#d4c9b0] last:border-0 last:mb-0 group">
          <div className="absolute -left-[37px] top-1 w-4 h-4 rounded-full bg-[#4a8c42] border-2 border-[#faf8f3] flex items-center justify-center text-[7px] text-white">
            {icones[e.tipo] || '📝'}
          </div>
          <div className="flex justify-between items-start">
            <div>
              <div className="font-mono text-[0.7rem] text-[#b8906a] mb-0.5">{fmtData(e.data)}</div>
              <div className="font-bold text-[0.88rem] text-[#1a3a0f]">{e.tipo.charAt(0).toUpperCase() + e.tipo.slice(1)}</div>
            </div>
            <button 
              onClick={() => onDeleteEvent(e.id)}
              className="opacity-0 group-hover:opacity-100 p-1 text-[#c0392b] hover:bg-red-50 rounded transition-all"
              title="Excluir evento"
            >
              <Trash2 size={14} />
            </button>
          </div>
          <div className="text-[0.8rem] text-[#777] mt-1 font-mono leading-relaxed">
            {e.obs}
            {e.resp && <div className="mt-1 text-[#aaa]">👤 {e.resp}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}

function NutricaoTab({ animal, onNavigateToDiet, onNavigateToECC, onUploadImage }: { animal: Animal, onNavigateToDiet: () => void, onNavigateToECC: () => void, onUploadImage: (file: File) => Promise<void> }) {
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setUploading(true);
      await onUploadImage(e.target.files[0]);
      setUploading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      <div>
        <div className="flex items-center gap-2.5 mb-3 uppercase font-mono text-[0.72rem] font-bold text-[#8b6347] tracking-wider after:content-[''] after:flex-1 after:h-[1px] after:bg-[#d4c9b0]">
          Condição Corporal (ECC)
        </div>
        <div className="grid grid-cols-2 gap-3">
          <StatCard val={animal.ecc} lbl="ECC Atual" variant={animal.ecc < 2.5 || animal.ecc > 3.5 ? 'danger' : 'success'} />
          <StatCard val="3.0–3.5" lbl="Ideal p/ fase" />
        </div>
        <div className="mt-4 flex gap-2">
          <button onClick={onNavigateToECC} className="flex-1 bg-[#4a8c42] text-white px-4 py-2 rounded-lg font-mono text-[0.72rem] font-bold flex items-center justify-center gap-1.5 hover:brightness-110 transition-all">
            <Camera size={14} /> Avaliar ECC
          </button>
          <button onClick={onNavigateToDiet} className="flex-1 bg-[#2d5a27] text-white px-4 py-2 rounded-lg font-mono text-[0.72rem] font-bold flex items-center justify-center gap-1.5 hover:brightness-110 transition-all">
            <Wheat size={14} /> Formular Dieta
          </button>
        </div>
        
        <div className="mt-5">
          <div className="flex items-center justify-between mb-3">
            <div className="uppercase font-mono text-[0.72rem] font-bold text-[#8b6347] tracking-wider">Fotos ECC</div>
            <label className="bg-[#e8d5c0] text-[#5c3d2e] p-2 rounded-full cursor-pointer hover:bg-[#d4c9b0]">
              <Upload size={16} />
              <input type="file" accept="image/*" className="hidden" onChange={handleFileChange} disabled={uploading} />
            </label>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {animal.imagensECC?.map((url, i) => (
              <img key={i} src={url} alt={`ECC ${i}`} className="h-20 w-full object-cover rounded-md border border-[#d4c9b0]" />
            ))}
          </div>
        </div>
      </div>
      <div>
        <div className="flex items-center gap-2.5 mb-3 uppercase font-mono text-[0.72rem] font-bold text-[#8b6347] tracking-wider after:content-[''] after:flex-1 after:h-[1px] after:bg-[#d4c9b0]">
          Recomendações
        </div>
        <div className="bg-[#f0ebe0] rounded-lg p-4 font-mono text-[0.75rem] leading-loose text-[#5c3d2e]">
          <div>📊 <strong>ECC alvo:</strong> 3.25–3.75</div>
          <div>🌾 <strong>FDN mín.:</strong> 28–32% da MS</div>
          <div>⚡ <strong>ENl mant.:</strong> ~{(0.080 * Math.pow(animal.peso || 500, 0.75)).toFixed(2)} Mcal/dia</div>
          <div>🥛 <strong>ENl prod.:</strong> ~{((animal.producao || 20) * 0.74).toFixed(2)} Mcal/dia</div>
        </div>
      </div>
    </div>
  );
}

function Row({ label, val }: { label: string, val: any }) {
  return (
    <tr className="border-b border-slate-100 last:border-0 hover:bg-slate-50/50 transition-colors">
      <td className="py-2.5 text-slate-400 font-mono text-xs w-1/3 uppercase font-semibold">{label}</td>
      <td className="py-2.5 font-bold text-slate-800 text-sm">{val}</td>
    </tr>
  );
}

function StatCard({ val, lbl, variant }: { val: any, lbl: string, variant?: 'success' | 'warn' | 'danger' | 'info' | 'gold' }) {
  const styles: any = {
    success: 'bg-emerald-50/60 border-emerald-200 text-emerald-800',
    warn: 'bg-amber-50/60 border-amber-200 text-amber-800',
    danger: 'bg-rose-50/60 border-rose-200 text-rose-800',
    info: 'bg-blue-50/60 border-blue-200 text-blue-800',
    gold: 'bg-amber-50/60 border-amber-300 text-amber-900',
    default: 'bg-slate-50/80 border-slate-200 text-slate-900'
  };
  return (
    <div className={cn(
      "border rounded-2xl p-3 text-center transition-all shadow-xs",
      styles[variant || 'default']
    )}>
      <div className="font-mono text-xl sm:text-2xl font-black leading-none">{val}</div>
      <div className="text-[10px] text-slate-400 uppercase tracking-wider mt-1.5 font-mono font-semibold">{lbl}</div>
    </div>
  );
}
