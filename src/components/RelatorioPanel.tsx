import React from 'react';
import { Animal } from '../types';
import { cn } from '../lib/utils';
import { calcIP } from '../lib/calculations';
import { Printer, Download, FileText, Share2 } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

interface RelatorioPanelProps {
  rebanho: Animal[];
}

export default function RelatorioPanel({ rebanho }: RelatorioPanelProps) {
  const lact = rebanho.filter(a => a.status === 'lactando' && a.tipo === 'leite');
  const prodTotal = lact.reduce((s, a) => s + (a.producao || 0), 0);
  const prodMedia = lact.length ? prodTotal / lact.length : 0;
  const prenhas = rebanho.filter(a => a.status === 'prenhe').length;

  // Prepare chart data (example: aggregating events over time)
  const chartData = rebanho
    .flatMap(a => a.eventos.map(e => ({ ...e, animalNome: a.nome })))
    .filter(e => e.tipo === 'producao' || e.tipo === 'ecc')
    .slice(-20) // Limit to last 20 events
    .sort((a, b) => new Date(a.data).getTime() - new Date(b.data).getTime())
    .map(e => ({
      data: new Date(e.data).toLocaleDateString('pt-BR'),
      producao: e.tipo === 'producao' ? (e.dados?.valor || 0) : null,
      ecc: e.tipo === 'ecc' ? (e.dados?.valor || 0) : null,
    }));

  const exportCSV = () => {
    let csv = 'Brinco,Nome,Lote,Tipo,Raça,Status,Peso (kg),ECC,Produção (L/d),Partos,Nascimento\n';
    rebanho.forEach(a => {
      csv += `"${a.brinco}","${a.nome || ''}","${a.lote || ''}","${a.tipo}","${a.raca}","${a.status}",${a.peso || 0},${a.ecc || 0},${a.producao || 0},${a.partos || 0},"${a.nasc || ''}"\n`;
    });
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const lnk = document.createElement('a');
    lnk.href = url;
    lnk.download = 'nutrumin_rebanho.csv';
    lnk.click();
  };

  const exportHerdPDF = () => {
    const doc = new jsPDF();
    doc.text('Relatório Completo do Rebanho - ' + new Date().toLocaleDateString('pt-BR'), 14, 15);
    
    rebanho.forEach((a, index) => {
      if (index > 0) doc.addPage();
      doc.text(`Animal: ${a.nome || 'Sem nome'} (#${a.brinco})`, 14, 25);
      
      const historyData = a.eventos.map(e => [
        new Date(e.data).toLocaleDateString('pt-BR'),
        e.tipo,
        e.obs || '—'
      ]);

      autoTable(doc, {
        head: [['Data', 'Tipo', 'Observações']],
        body: historyData,
        startY: 35,
      });
    });
    
    doc.save('nutrumin_rebanho_completo.pdf');
  };

  const shareWhatsApp = () => {
    const text = `*RELATÓRIO NUTRI RUMIN PRO*\n` +
      `📅 Data: ${new Date().toLocaleDateString('pt-BR')}\n\n` +
      `📊 *RESUMO DO REBANHO*\n` +
      `• Total de Animais: ${rebanho.length}\n` +
      `• Em Lactação: ${lact.length}\n` +
      `• Produção Total: ${prodTotal.toFixed(1)} L/dia\n` +
      `• Produção Média: ${prodMedia.toFixed(1)} L/dia\n` +
      `• Fêmeas Prenhes: ${prenhas}\n\n` +
      `🐄 *PRINCIPAIS ANIMAIS (LEITE)*\n` +
      rebanho.filter(a => a.tipo === 'leite').sort((a,b) => (b.producao||0)-(a.producao||0)).slice(0, 5).map(a => `• ${a.nome || a.brinco}: ${a.producao}L`).join('\n') +
      `\n\n_Gerado via NutriRumin Pro_`;
    
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
  };

  return (
    <div className="animate-in fade-in duration-200 print-container space-y-6">
      <div className="hidden print:block mb-8 border-b-2 border-emerald-800 pb-4">
        <div className="font-extrabold text-2xl text-emerald-900">Relatório Zootécnico Oficial</div>
        <div className="font-mono text-sm text-slate-500">{new Date().toLocaleDateString('pt-BR')}</div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <span>Relatórios Zootécnicos</span>
          </h1>
          <p className="text-slate-500 text-xs sm:text-sm mt-0.5">
            Métricas de lactação, curvas de produção, histórico reprodutivo e balanço geral
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button 
            onClick={() => window.print()} 
            className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 px-3.5 py-2 rounded-xl font-mono text-xs font-semibold flex items-center gap-2 transition-all shadow-xs"
          >
            <Printer size={15} /> Imprimir
          </button>
          <button 
            onClick={exportCSV} 
            className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 px-3.5 py-2 rounded-xl font-mono text-xs font-semibold flex items-center gap-2 transition-all shadow-xs"
          >
            <Download size={15} /> CSV
          </button>
          <button 
            onClick={exportHerdPDF} 
            className="bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100 px-3.5 py-2 rounded-xl font-mono text-xs font-semibold flex items-center gap-2 transition-all shadow-xs"
          >
            <FileText size={15} /> PDF Geral
          </button>
          <button 
            onClick={shareWhatsApp} 
            className="bg-[#25D366] hover:bg-[#20bd5a] text-white px-3.5 py-2 rounded-xl font-mono text-xs font-bold flex items-center gap-2 transition-all shadow-xs"
          >
            <Share2 size={15} /> WhatsApp
          </button>
        </div>
      </div>

      <div className="space-y-6">
        {/* KPI Overview */}
        <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
          <div className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
            <FileText size={18} className="text-emerald-600" />
            <span>Resumo Executivo do Rebanho — {new Date().toLocaleDateString('pt-BR')}</span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <StatCard val={rebanho.length} lbl="Total Animais" />
            <StatCard val={lact.length} lbl="Em Lactação" variant="success" />
            <StatCard val={prodTotal.toFixed(0) + ' L'} lbl="Prod. Total/dia" />
            <StatCard val={prodMedia.toFixed(1) + ' L'} lbl="Prod. Média" variant="success" />
            <StatCard val={prenhas} lbl="Fêmeas Prenhes" variant="info" />
          </div>
        </div>

        {/* Charts & Trends */}
        <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
          <div className="text-sm font-bold text-slate-900 mb-4 flex items-center justify-between">
            <span>Curva de Produção e Condição Corporal (ECC)</span>
            <span className="text-[11px] font-mono text-slate-400">Últimos eventos</span>
          </div>
          <div className="h-[320px] w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="data" stroke="#94a3b8" fontSize={11} />
                <YAxis yAxisId="left" stroke="#10b981" fontSize={11} />
                <YAxis yAxisId="right" orientation="right" stroke="#f59e0b" fontSize={11} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }} 
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                <Line yAxisId="left" type="monotone" dataKey="producao" stroke="#059669" strokeWidth={2.5} activeDot={{ r: 6 }} name="Produção (L/dia)" />
                <Line yAxisId="right" type="monotone" dataKey="ecc" stroke="#d97706" strokeWidth={2} strokeDasharray="4 4" name="Escore Corporal (ECC)" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Individual Production Table */}
        <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm">
          <div className="p-5 sm:p-6 border-b border-slate-100 flex items-center justify-between">
            <div className="text-sm font-bold text-slate-900">
              Desempenho Individual de Leite ({rebanho.filter(a => a.tipo === 'leite').length} fêmeas)
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-mono text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="p-3.5 text-left">Brinco</th>
                  <th className="p-3.5 text-left">Nome</th>
                  <th className="p-3.5 text-left">Lote</th>
                  <th className="p-3.5 text-left">Raça</th>
                  <th className="p-3.5 text-left">Status</th>
                  <th className="p-3.5 text-right">Produção (L/d)</th>
                  <th className="p-3.5 text-right">ECC</th>
                  <th className="p-3.5 text-right">IEP (dias)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rebanho.filter(a => a.tipo === 'leite').sort((a, b) => (b.producao || 0) - (a.producao || 0)).map(a => (
                  <tr key={a.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="p-3.5 font-mono font-bold text-emerald-800">#{a.brinco}</td>
                    <td className="p-3.5 font-bold text-slate-900">{a.nome || '—'}</td>
                    <td className="p-3.5 font-mono text-slate-500">{a.lote || '—'}</td>
                    <td className="p-3.5 text-slate-600">{a.raca}</td>
                    <td className="p-3.5">
                      <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 rounded-full text-[10px] font-bold font-mono uppercase">
                        {a.status}
                      </span>
                    </td>
                    <td className="p-3.5 text-right font-mono font-black text-emerald-700">
                      {a.producao > 0 ? `${a.producao} L` : '—'}
                    </td>
                    <td className="p-3.5 text-right font-mono font-semibold text-slate-700">{a.ecc}</td>
                    <td className="p-3.5 text-right font-mono text-slate-500">{calcIP(a) || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ val, lbl, variant }: { val: any, lbl: string, variant?: string }) {
  const styles: any = {
    info: 'bg-blue-50/60 border-blue-200 text-blue-800',
    success: 'bg-emerald-50/60 border-emerald-200 text-emerald-800',
    default: 'bg-slate-50/80 border-slate-200 text-slate-900'
  };
  return (
    <div className={cn(
      "border rounded-2xl p-3.5 text-center transition-all shadow-xs",
      styles[variant || 'default']
    )}>
      <div className="font-mono text-xl sm:text-2xl font-black leading-none">{val}</div>
      <div className="text-[10px] text-slate-400 uppercase tracking-wider mt-1.5 font-mono font-semibold">{lbl}</div>
    </div>
  );
}
