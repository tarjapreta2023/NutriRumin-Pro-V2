import React, { useState, useEffect } from 'react';
import { Animal, Event } from '../types';
import { cn } from '../lib/utils';
import { X, Save } from 'lucide-react';

interface ModalAnimalProps {
  onClose: () => void;
  onSave: (animal: Animal) => void;
  editingAnimal: Animal | null;
  lotes: {id: string, nome: string}[];
}

export function ModalAnimal({ onClose, onSave, editingAnimal, lotes }: ModalAnimalProps) {
  const [formData, setFormData] = useState<Partial<Animal>>({
    brinco: '',
    nome: '',
    tipo: 'leite',
    raca: 'Holandês',
    sexo: 'femea',
    peso: 400,
    status: 'lactando',
    ecc: 3,
    producao: 20,
    partos: 1,
    pedigree: '',
    obs: '',
    nasc: new Date().toISOString().split('T')[0]
  });

  useEffect(() => {
    if (editingAnimal) setFormData(editingAnimal);
  }, [editingAnimal]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { id, value } = e.target;
    setFormData(prev => ({ ...prev, [id.replace('m-', '')]: value }));
  };

  const handleSave = () => {
    const brincoTrimmed = formData.brinco?.trim();
    if (!brincoTrimmed) {
      alert('Brinco é obrigatório!');
      return;
    }
    
    // Explicitly sanitize and convert fields
    const animalPayload: Animal = {
      id: editingAnimal?.id || 'A' + Date.now(),
      brinco: brincoTrimmed,
      nome: formData.nome?.trim() || `Animal #${brincoTrimmed}`,
      tipo: (formData.tipo as any) || 'leite',
      raca: formData.raca || 'Holandês',
      sexo: (formData.sexo as any) || 'femea',
      nasc: formData.nasc || new Date().toISOString().split('T')[0],
      peso: Number(formData.peso || 0),
      status: (formData.status as any) || 'lactando',
      ecc: Number(formData.ecc || 3),
      producao: Number(formData.producao || 0),
      partos: Number(formData.partos || 0),
      pedigree: formData.pedigree || '',
      obs: formData.obs || '',
      eventos: editingAnimal?.eventos || [],
      producoes: editingAnimal?.producoes || [],
    };

    if (formData.lote) {
      animalPayload.lote = formData.lote;
    }
    if (editingAnimal?.fotoUrl) {
      animalPayload.fotoUrl = editingAnimal.fotoUrl;
    }
    if (editingAnimal?.imagensECC) {
      animalPayload.imagensECC = editingAnimal.imagensECC;
    }
    if (editingAnimal?.gmd != null) {
      animalPayload.gmd = editingAnimal.gmd;
    }

    onSave(animalPayload);
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-[1000] flex items-center justify-center p-2.5 sm:p-4 md:p-6 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#faf8f3] rounded-2xl w-full max-w-2xl max-h-[94vh] sm:max-h-[90vh] flex flex-col shadow-2xl relative border border-[#d4c9b0]/80 overflow-hidden animate-in zoom-in-95 duration-200">
        
        {/* Modal Header */}
        <div className="p-4 sm:p-6 pb-3 border-b border-[#d4c9b0]/60 flex items-center justify-between gap-3 bg-[#faf8f3]">
          <h3 className="font-display text-[1.15rem] sm:text-[1.3rem] text-[#2d5a27] font-bold truncate">
            {editingAnimal ? '✏️ Editar Animal' : '🐄 Cadastrar Animal'}
          </h3>
          <button 
            onClick={onClose} 
            className="w-10 h-10 -mr-1 flex items-center justify-center rounded-xl text-slate-400 hover:text-[#c0392b] hover:bg-slate-200/60 active:scale-95 transition-all"
            aria-label="Fechar"
          >
            <X size={22} />
          </button>
        </div>
        
        {/* Scrollable Form Content */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
            <div>
              <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#8b6347] uppercase tracking-wider mb-1.5">Brinco / Identificação *</label>
              <input 
                type="text" 
                id="m-brinco" 
                value={formData.brinco} 
                onChange={handleChange} 
                placeholder="Ex: 014, BR-202"
                className="w-full px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border-1.5 border-[#d4c9b0] rounded-xl font-serif text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none" 
              />
            </div>
            <div>
              <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#8b6347] uppercase tracking-wider mb-1.5">Nome / Apelido</label>
              <input 
                type="text" 
                id="m-nome" 
                value={formData.nome} 
                onChange={handleChange} 
                placeholder="Ex: Mimosa, Estrela"
                className="w-full px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border-1.5 border-[#d4c9b0] rounded-xl font-serif text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none" 
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
            <div>
              <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#8b6347] uppercase tracking-wider mb-1.5">Aptidão / Tipo</label>
              <select 
                id="m-tipo" 
                value={formData.tipo} 
                onChange={handleChange} 
                className="w-full px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border-1.5 border-[#d4c9b0] rounded-xl font-serif text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none cursor-pointer"
              >
                <option value="leite">Bovino de Leite</option>
                <option value="corte">Bovino de Corte</option>
                <option value="dupla">Dupla Aptidão</option>
              </select>
            </div>
            <div>
              <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#8b6347] uppercase tracking-wider mb-1.5">Raça Predominante</label>
              <select 
                id="m-raca" 
                value={formData.raca} 
                onChange={handleChange} 
                className="w-full px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border-1.5 border-[#d4c9b0] rounded-xl font-serif text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none cursor-pointer"
              >
                <option value="Holandês">Holandês (HF)</option>
                <option value="Jersey">Jersey</option>
                <option value="Girolando">Girolando</option>
                <option value="Nelore">Nelore</option>
                <option value="Angus">Angus</option>
                <option value="Senepol">Senepol</option>
                <option value="Brahman">Brahman</option>
                <option value="Cruzamento">Mestiço / Cruzamento</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
            <div>
              <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#8b6347] uppercase tracking-wider mb-1.5">Peso Vivo (kg)</label>
              <input 
                type="number" 
                id="m-peso" 
                value={formData.peso} 
                onChange={handleChange} 
                className="w-full px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border-1.5 border-[#d4c9b0] rounded-xl font-serif text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none" 
              />
            </div>
            <div>
              <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#8b6347] uppercase tracking-wider mb-1.5">Status Reprod./Prod.</label>
              <select 
                id="m-status" 
                value={formData.status} 
                onChange={handleChange} 
                className="w-full px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border-1.5 border-[#d4c9b0] rounded-xl font-serif text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none cursor-pointer"
              >
                <option value="lactando">Em Lactação</option>
                <option value="seca">Período Seco</option>
                <option value="prenhe">Prenhe</option>
                <option value="recria">Recria</option>
                <option value="descarte">Descarte</option>
                <option value="engorda">Engorda</option>
                <option value="terminacao">Terminação</option>
                <option value="cria">Cria</option>
              </select>
            </div>
            <div>
              <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#8b6347] uppercase tracking-wider mb-1.5">ECC (1 a 5)</label>
              <input 
                type="number" 
                id="m-ecc" 
                value={formData.ecc} 
                onChange={handleChange} 
                min="1" 
                max="5" 
                step="0.25" 
                className="w-full px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border-1.5 border-[#d4c9b0] rounded-xl font-serif text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none" 
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
            <div>
              <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#8b6347] uppercase tracking-wider mb-1.5">Sexo</label>
              <select 
                id="m-sexo" 
                value={formData.sexo || 'femea'} 
                onChange={handleChange} 
                className="w-full px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border-1.5 border-[#d4c9b0] rounded-xl font-serif text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none cursor-pointer"
              >
                <option value="femea">Fêmea</option>
                <option value="macho">Macho Inteiro</option>
                <option value="macho_cast">Macho Castrado</option>
              </select>
            </div>
            <div>
              <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#8b6347] uppercase tracking-wider mb-1.5">Data Nascimento</label>
              <input 
                type="date" 
                id="m-nasc" 
                value={formData.nasc || ''} 
                onChange={handleChange} 
                className="w-full px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border-1.5 border-[#d4c9b0] rounded-xl font-serif text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none" 
              />
            </div>
            <div>
              <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#8b6347] uppercase tracking-wider mb-1.5">Lote / Grupo</label>
              <select 
                id="m-lote" 
                value={formData.lote || ''} 
                onChange={handleChange} 
                className="w-full px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border-1.5 border-[#d4c9b0] rounded-xl font-serif text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none cursor-pointer"
              >
                <option value="">Sem Lote Definido</option>
                {lotes.map(l => (
                  <option key={l.id} value={l.nome}>{l.nome}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Modal Action Footer */}
        <div className="p-4 sm:p-6 pt-3 border-t border-[#d4c9b0]/60 bg-[#faf8f3] flex flex-col-reverse sm:flex-row gap-2.5 sm:gap-3">
          <button 
            type="button"
            onClick={onClose} 
            className="w-full sm:flex-1 min-h-[46px] bg-transparent border-2 border-[#2d5a27] text-[#2d5a27] py-2.5 sm:py-3 px-4 rounded-xl font-mono font-bold hover:bg-[#2d5a27]/10 active:scale-98 transition-all flex items-center justify-center cursor-pointer text-sm"
          >
            Cancelar
          </button>
          <button 
            type="button"
            onClick={handleSave} 
            className="w-full sm:flex-1 min-h-[46px] bg-[#2d5a27] text-white py-2.5 sm:py-3 px-4 rounded-xl font-mono font-bold hover:bg-[#1f3f1b] shadow-md shadow-emerald-950/20 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer text-sm"
          >
            <Save size={18} /> Salvar Animal
          </button>
        </div>
      </div>
    </div>
  );
}

interface ModalEventoProps {
  animal: Animal;
  onClose: () => void;
  onSave: (event: Event) => void;
}

export function ModalEvento({ animal, onClose, onSave }: ModalEventoProps) {
  const [tipo, setTipo] = useState('producao');
  const [data, setData] = useState(new Date().toISOString().split('T')[0]);
  const [resp, setResp] = useState('');
  const [obs, setObs] = useState('');
  const [extraData, setExtraData] = useState<any>({});

  const handleSave = () => {
    onSave({
      id: 'ev' + Date.now(),
      tipo,
      data,
      resp,
      obs,
      dados: extraData
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-[1000] flex items-center justify-center p-2.5 sm:p-4 md:p-6 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#faf8f3] rounded-2xl w-full max-w-lg max-h-[94vh] sm:max-h-[90vh] flex flex-col shadow-2xl relative border border-[#d4c9b0]/80 overflow-hidden animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="p-4 sm:p-6 pb-3 border-b border-[#d4c9b0]/60 flex items-center justify-between gap-3 bg-[#faf8f3]">
          <h3 className="font-display text-[1.15rem] sm:text-[1.3rem] text-[#2d5a27] font-bold truncate">
            Registrar Evento: #{animal.brinco} {animal.nome}
          </h3>
          <button 
            onClick={onClose} 
            className="w-10 h-10 -mr-1 flex items-center justify-center rounded-xl text-slate-400 hover:text-[#c0392b] hover:bg-slate-200/60 active:scale-95 transition-all"
            aria-label="Fechar"
          >
            <X size={22} />
          </button>
        </div>
        
        {/* Form Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
            <div>
              <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#8b6347] uppercase tracking-wider mb-1.5">Tipo de Evento</label>
              <select 
                value={tipo} 
                onChange={(e) => setTipo(e.target.value)} 
                className="w-full px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border-1.5 border-[#d4c9b0] rounded-xl font-serif text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none cursor-pointer"
              >
                <option value="producao">🥛 Produção / Pesagem de Leite</option>
                <option value="pesagem">⚖️ Pesagem Corporal</option>
                <option value="parto">🐄 Parto</option>
                <option value="cobertura">🐂 Inseminação / Cobertura</option>
                <option value="prenhe">🔵 Diagnóstico de Gestação</option>
                <option value="vacinacao">💉 Vacinação / Vermífugo</option>
              </select>
            </div>
            <div>
              <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#8b6347] uppercase tracking-wider mb-1.5">Data</label>
              <input 
                type="date" 
                value={data} 
                onChange={(e) => setData(e.target.value)} 
                className="w-full px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border-1.5 border-[#d4c9b0] rounded-xl font-serif text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none" 
              />
            </div>
          </div>

          {tipo === 'producao' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4 p-3 bg-emerald-50/70 border border-emerald-200/70 rounded-xl">
              <div>
                <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#2d5a27] uppercase tracking-wider mb-1.5">L/dia</label>
                <input 
                  type="number" 
                  step="0.1"
                  placeholder="Ex: 24.5"
                  onChange={(e) => setExtraData({...extraData, producao: parseFloat(e.target.value)})} 
                  className="w-full px-3 py-2 min-h-[44px] bg-white border border-emerald-300 rounded-lg font-serif text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none" 
                />
              </div>
              <div>
                <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#2d5a27] uppercase tracking-wider mb-1.5">Gordura %</label>
                <input 
                  type="number" 
                  step="0.05"
                  placeholder="Ex: 3.8"
                  onChange={(e) => setExtraData({...extraData, gordura: parseFloat(e.target.value)})} 
                  className="w-full px-3 py-2 min-h-[44px] bg-white border border-emerald-300 rounded-lg font-serif text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none" 
                />
              </div>
              <div>
                <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#2d5a27] uppercase tracking-wider mb-1.5">Proteína %</label>
                <input 
                  type="number" 
                  step="0.05"
                  placeholder="Ex: 3.2"
                  onChange={(e) => setExtraData({...extraData, proteina: parseFloat(e.target.value)})} 
                  className="w-full px-3 py-2 min-h-[44px] bg-white border border-emerald-300 rounded-lg font-serif text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none" 
                />
              </div>
            </div>
          )}

          {tipo === 'pesagem' && (
            <div className="p-3 bg-amber-50/70 border border-amber-200/70 rounded-xl">
              <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#8b6347] uppercase tracking-wider mb-1.5">Novo Peso Vivo (kg)</label>
              <input 
                type="number" 
                step="1"
                placeholder="Ex: 480"
                onChange={(e) => setExtraData({...extraData, peso: parseFloat(e.target.value)})} 
                className="w-full px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border border-amber-300 rounded-xl font-serif text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none" 
              />
            </div>
          )}

          {tipo === 'vacinacao' && (
            <div className="p-3 bg-blue-50/70 border border-blue-200/70 rounded-xl">
              <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-blue-900 uppercase tracking-wider mb-1.5">Data Prevista Reforço</label>
              <input 
                type="date" 
                value={extraData.reforco || ''} 
                onChange={(e) => setExtraData({...extraData, reforco: e.target.value})} 
                className="w-full px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border border-blue-300 rounded-xl font-serif text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none" 
              />
            </div>
          )}

          <div className="border-t border-[#d4c9b0]/60 pt-3">
            <div className="flex items-center gap-3 mb-2 cursor-pointer select-none">
              <input 
                type="checkbox" 
                id="m-notificacao" 
                checked={extraData.lembrete || false} 
                onChange={(e) => setExtraData({...extraData, lembrete: e.target.checked})} 
                className="w-5 h-5 rounded text-[#2d5a27] focus:ring-[#2d5a27] cursor-pointer" 
              />
              <label htmlFor="m-notificacao" className="font-mono text-xs font-bold text-[#8b6347] uppercase tracking-wider cursor-pointer">
                Ativar Lembrete Recorrente
              </label>
            </div>
            {extraData.lembrete && (
              <div className="mt-2">
                <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#8b6347] uppercase tracking-wider mb-1.5">Frequência (meses)</label>
                <input 
                  type="number" 
                  value={extraData.frequencia || 1} 
                  onChange={(e) => setExtraData({...extraData, frequencia: parseInt(e.target.value)})} 
                  min="1" 
                  className="w-full px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border-1.5 border-[#d4c9b0] rounded-xl font-serif text-[15px] sm:text-[0.88rem] outline-none" 
                />
              </div>
            )}
          </div>

          <div>
            <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#8b6347] uppercase tracking-wider mb-1.5">Responsável / Veterinário</label>
            <input 
              type="text" 
              value={resp} 
              placeholder="Nome do operador ou veterinário"
              onChange={(e) => setResp(e.target.value)} 
              className="w-full px-3.5 py-2.5 sm:py-2 min-h-[44px] bg-white border-1.5 border-[#d4c9b0] rounded-xl font-serif text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none" 
            />
          </div>
          <div>
            <label className="block font-mono text-[0.72rem] sm:text-xs font-bold text-[#8b6347] uppercase tracking-wider mb-1.5">Observações</label>
            <textarea 
              value={obs} 
              placeholder="Detalhes do lote, medicação utilizada, sintomas..."
              onChange={(e) => setObs(e.target.value)} 
              rows={3}
              className="w-full p-3 bg-white border-1.5 border-[#d4c9b0] rounded-xl font-serif text-[15px] sm:text-[0.88rem] focus:border-[#2d5a27] outline-none resize-none" 
            />
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-6 pt-3 border-t border-[#d4c9b0]/60 bg-[#faf8f3] flex flex-col-reverse sm:flex-row gap-2.5 sm:gap-3">
          <button 
            type="button"
            onClick={onClose} 
            className="w-full sm:flex-1 min-h-[46px] bg-transparent border-2 border-[#2d5a27] text-[#2d5a27] py-2.5 sm:py-3 px-4 rounded-xl font-mono font-bold hover:bg-[#2d5a27]/10 active:scale-98 transition-all flex items-center justify-center cursor-pointer text-sm"
          >
            Cancelar
          </button>
          <button 
            type="button"
            onClick={handleSave} 
            className="w-full sm:flex-1 min-h-[46px] bg-[#2d5a27] text-white py-2.5 sm:py-3 px-4 rounded-xl font-mono font-bold hover:bg-[#1f3f1b] shadow-md shadow-emerald-950/20 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer text-sm"
          >
            <Save size={18} /> Salvar Evento
          </button>
        </div>
      </div>
    </div>
  );
}
