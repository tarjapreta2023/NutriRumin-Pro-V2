import React, { useState, useRef, useEffect, ChangeEvent } from 'react';
import { Animal, Event } from '../types';
import { cn } from '../lib/utils';
import { Camera, Upload, Save, Info, AlertCircle, Trash2 } from 'lucide-react';
import { analyzeECC, ECCAnalysis } from '../services/geminiService';

interface ECCPanelProps {
  rebanho: Animal[];
  onSaveECC: (aid: string, event: Event) => void;
}

export default function ECCPanel({ rebanho, onSaveECC }: ECCPanelProps) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [capturedImg, setCapturedImg] = useState<string | null>(null);
  const [eccValue, setEccValue] = useState<number>(0);
  const [analyzing, setAnalyzing] = useState(false);
  const [selectedAnimalId, setSelectedAnimalId] = useState('');
  const [obs, setObs] = useState('');
  const [analysisResult, setAnalysisResult] = useState<ECCAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const toggleCamera = async () => {
    setError(null);
    if (stream) {
      stream.getTracks().forEach(t => t.stop());
      setStream(null);
    } else {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        setStream(s);
        if (videoRef.current) videoRef.current.srcObject = s;
      } catch (e) {
        setError('Erro ao acessar câmera. Verifique as permissões.');
      }
    }
  };

  const capture = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    canvasRef.current.width = videoRef.current.videoWidth;
    canvasRef.current.height = videoRef.current.videoHeight;
    ctx?.drawImage(videoRef.current, 0, 0);
    const data = canvasRef.current.toDataURL('image/jpeg', 0.8);
    setCapturedImg(data);
    if (stream) {
      stream.getTracks().forEach(t => t.stop());
      setStream(null);
    }
    analyze(data);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const data = e.target?.result as string;
        setCapturedImg(data);
        analyze(data);
      };
      reader.readAsDataURL(file);
    }
  };

  const discardCapture = () => {
    setCapturedImg(null);
    setEccValue(0);
    setAnalysisResult(null);
    setObs('');
    setError(null);
  };

  const analyze = async (img: string) => {
    setAnalyzing(true);
    setError(null);
    setAnalysisResult(null);
    try {
      const result = await analyzeECC(img);
      setEccValue(result.ecc);
      setAnalysisResult(result);
      if (result.recomendacao) {
        setObs(prev => prev ? `${prev}\n\nRecomendação IA: ${result.recomendacao}` : `Recomendação IA: ${result.recomendacao}`);
      }
    } catch (e) {
      console.error("Erro na análise ECC:", e);
      setError(e instanceof Error ? e.message : 'Falha na análise da imagem.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSave = () => {
    if (!selectedAnimalId || eccValue === 0) {
      alert('Selecione um animal e realize a avaliação.');
      return;
    }
    const event: Event = {
      id: 'ev' + Date.now(),
      tipo: 'ecc',
      data: new Date().toISOString().split('T')[0],
      dados: { ecc: eccValue }, // REMOVED img: capturedImg per constraint
      resp: 'ECC IA (Imagem)',
      obs
    };
    onSaveECC(selectedAnimalId, event);
    alert('Avaliação salva com sucesso!');
    setCapturedImg(null);
    setEccValue(0);
    setAnalysisResult(null);
  };

  return (
    <div className="animate-in fade-in duration-200 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
          <span>Avaliação de ECC por Visão Computacional</span>
        </h1>
        <p className="text-slate-500 text-xs sm:text-sm mt-0.5">
          Escore de Condição Corporal automatizado via Gemini AI e escala de Edmonson et al. (1.0 a 5.0)
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Camera and Capture Card */}
        <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-7 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Camera size={18} className="text-emerald-600" />
              <span>Captura e Reconhecimento</span>
            </h2>
            {stream && (
              <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-rose-50 text-rose-700 border border-rose-200 animate-pulse">
                <span className="w-2 h-2 rounded-full bg-rose-600"></span> Ao Vivo
              </span>
            )}
          </div>
          
          <div className="relative bg-slate-950 rounded-2xl overflow-hidden aspect-[4/3] mb-4 border border-slate-800 shadow-inner">
            {!capturedImg ? (
              <>
                <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover" />
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none p-4">
                  <div className="border-2 border-dashed border-emerald-400/60 rounded-2xl w-[80%] h-[80%] relative flex items-center justify-center">
                    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-black/70 backdrop-blur-sm px-3 py-1 rounded-full text-white/90 text-xs font-mono font-medium whitespace-nowrap shadow-sm">
                      🐄 Alinhe a anca e garupa do animal
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="relative w-full h-full">
                <img src={capturedImg} className="w-full h-full object-cover" alt="Captura" />
                <button 
                  onClick={discardCapture}
                  className="absolute top-4 right-4 bg-rose-600 hover:bg-rose-500 text-white p-2.5 rounded-xl transition-all shadow-lg active:scale-95"
                  title="Descartar foto e tentar novamente"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            )}
            <canvas ref={canvasRef} className="hidden" />
          </div>

          <div className="flex gap-2 flex-wrap mb-5">
            <button 
              onClick={toggleCamera} 
              className={cn(
                "px-4 py-2.5 rounded-xl font-mono text-xs font-bold flex items-center gap-2 transition-all shadow-xs",
                stream 
                  ? "bg-rose-600 hover:bg-rose-500 text-white" 
                  : "bg-emerald-700 hover:bg-emerald-600 text-white"
              )}
            >
              <Camera size={16} /> {stream ? 'Desligar Câmera' : 'Abrir Câmera'}
            </button>
            <button 
              onClick={capture} 
              disabled={!stream} 
              className="bg-amber-400 hover:bg-amber-300 text-slate-950 px-4 py-2.5 rounded-xl font-mono text-xs font-bold flex items-center gap-2 disabled:opacity-40 transition-all shadow-xs active:scale-95"
            >
              <Save size={16} /> Capturar Frame
            </button>
            <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" className="hidden" />
            <button 
              onClick={() => fileInputRef.current?.click()} 
              className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 px-4 py-2.5 rounded-xl font-mono text-xs font-semibold flex items-center gap-2 transition-all shadow-xs"
            >
              <Upload size={16} /> Galeria / Foto
            </button>
          </div>

          {analyzing && (
            <div className="bg-emerald-900 text-white rounded-2xl p-5 text-center mb-5 animate-pulse border border-emerald-700">
              <div className="text-3xl mb-1.5 animate-bounce">🤖</div>
              <div className="font-bold text-sm">Gemini Vision em execução...</div>
              <div className="text-xs text-emerald-200/80 mt-1 font-mono">
                Identificando apófises transversas, ângulo da bacia e deposição de gordura
              </div>
            </div>
          )}

          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl p-4 mb-5 flex items-start gap-3 text-xs">
              <AlertCircle className="shrink-0 mt-0.5 text-rose-600" size={18} />
              <div className="font-mono leading-relaxed">{error}</div>
            </div>
          )}

          {analysisResult && (
            <div className="bg-gradient-to-r from-emerald-950 via-emerald-900 to-slate-900 text-white rounded-2xl p-6 text-center mb-5 border border-emerald-800/80 shadow-md">
              <span className="text-[11px] font-mono tracking-widest uppercase text-emerald-300 font-bold bg-emerald-900/80 px-2.5 py-0.5 rounded-full border border-emerald-700/60">
                Resultado Avaliado
              </span>
              <div className="font-mono text-5xl font-black text-amber-400 mt-2 leading-none">
                {eccValue.toFixed(2)}
              </div>
              <div className="text-sm font-bold text-white mt-1.5 uppercase tracking-wide">
                {analysisResult.classificacao}
              </div>
              <div className="text-xs text-slate-200 mt-2 font-mono leading-relaxed max-w-md mx-auto bg-white/5 p-3 rounded-xl border border-white/10">
                {analysisResult.pontos}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Selecionar Animal
              </label>
              <select 
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
                value={selectedAnimalId}
                onChange={(e) => setSelectedAnimalId(e.target.value)}
              >
                <option value="">Escolha um animal...</option>
                {rebanho.map(a => <option key={a.id} value={a.id}>#{a.brinco} — {a.nome || 'Sem nome'} ({a.raca})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Data do Registro
              </label>
              <input 
                type="date" 
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all" 
                defaultValue={new Date().toISOString().split('T')[0]} 
              />
            </div>
          </div>

          <div className="mb-5">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Observações Zootécnicas
            </label>
            <textarea 
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all min-h-[75px]"
              value={obs}
              onChange={(e) => setObs(e.target.value)}
              placeholder="Notas clínicas, escore manual comparado ou anotações zootécnicas..."
            />
          </div>

          <button 
            onClick={handleSave} 
            className="w-full bg-emerald-700 hover:bg-emerald-600 active:scale-[0.99] text-white py-3 rounded-xl font-mono text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-2"
          >
            <Save size={16} /> Salvar Avaliação no Histórico do Animal
          </button>
        </div>

        {/* Reference Scale Guide */}
        <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-7 shadow-sm space-y-6">
          <div>
            <h2 className="text-base font-bold text-slate-900">Guia Visual de Condição Corporal</h2>
            <p className="text-slate-500 text-xs mt-0.5">Escala de 1 a 5 para gado leiteiro e de corte</p>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {[
              { val: 1, label: 'Muito Magro', icon: '🦴', color: 'bg-rose-50 border-rose-200 text-rose-800' },
              { val: 2, label: 'Magro', icon: '😟', color: 'bg-amber-50 border-amber-200 text-amber-800' },
              { val: 3, label: 'Ideal', icon: '✅', color: 'bg-emerald-50 border-emerald-200 text-emerald-800 ring-2 ring-emerald-500/30' },
              { val: 4, label: 'Gordo', icon: '⚠️', color: 'bg-amber-50 border-amber-200 text-amber-800' },
              { val: 5, label: 'Obeso', icon: '🚨', color: 'bg-rose-50 border-rose-200 text-rose-800' }
            ].map(item => (
              <div key={item.val} className={cn("border rounded-2xl p-2.5 text-center transition-all", item.color)}>
                <div className="text-xl mb-1">{item.icon}</div>
                <div className="font-mono font-black text-sm">{item.val}.0</div>
                <div className="text-[10px] font-semibold leading-tight mt-1">{item.label}</div>
              </div>
            ))}
          </div>

          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-5 text-xs text-slate-700 space-y-3">
            <div className="font-bold text-slate-900 uppercase tracking-wider text-[11px] font-mono border-b border-slate-200 pb-2">
              Pontos Anatômicos Chave (Edmonson)
            </div>
            <div className="grid grid-cols-1 gap-2.5 font-mono text-[11px]">
              <div className="flex items-start gap-2">
                <span className="text-emerald-700 font-bold">01.</span>
                <span><strong>Ligamento sacro-isquiático:</strong> avalia a concavidade e perda muscular entre íquio e ílio.</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-emerald-700 font-bold">02.</span>
                <span><strong>Tuberosidade isquiática (ponta da nádega):</strong> presença de almofada de gordura subcutânea.</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-emerald-700 font-bold">03.</span>
                <span><strong>Tuberosidade ilíaca (ponta da anca):</strong> formato pontiagudo em V ou arredondado em U.</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-emerald-700 font-bold">04.</span>
                <span><strong>Apófises espinhosas lombares:</strong> serrilhado visível ou linha de dorso contínua.</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-emerald-700 font-bold">05.</span>
                <span><strong>Costelas curtas (flanco):</strong> cobertura de gordura e proeminência óssea.</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
