import { Food, DietItem, Animal } from '../types';

export function calcGMD(a: Animal) {
  const pesagens = (a.eventos || [])
    .filter(e => e.tipo === 'pesagem' && e.dados?.peso)
    .sort((x, y) => new Date(y.data).getTime() - new Date(x.data).getTime());
    
  if (pesagens.length < 2) return null;
  
  const p1 = pesagens[0]; // mais recente
  const p2 = pesagens[1]; // anterior
  
  const pesoDiff = Number(p1.dados.peso) - Number(p2.dados.peso);
  const dataDiff = (new Date(p1.data).getTime() - new Date(p2.data).getTime()) / 86400000;
  
  if (dataDiff === 0) return 0;
  return pesoDiff / dataDiff;
}

export function calcIdade(nasc: string) {
  if (!nasc) return '—';
  const d = new Date(), n = new Date(nasc);
  const diff = d.getTime() - n.getTime();
  const anos = Math.floor(diff / 31557600000);
  const meses = Math.floor((diff % 31557600000) / 2629800000);
  return anos > 0 ? `${anos}a ${meses}m` : `${meses} meses`;
}

export function fmtData(d: string) {
  if (!d) return '—';
  const dt = new Date(d + 'T00:00:00');
  return dt.toLocaleDateString('pt-BR');
}

export function calcIP(a: Animal) {
  const partos = (a.eventos || []).filter(e => e.tipo === 'parto').sort((x, y) => new Date(y.data).getTime() - new Date(x.data).getTime());
  if (partos.length < 2) return null;
  const diff = new Date(partos[0].data).getTime() - new Date(partos[1].data).getTime();
  return Math.round(diff / 86400000);
}

export function calcAnestro(a: Animal) {
  const reproEvts = (a.eventos || [])
    .filter(e => e.tipo === 'parto' || e.tipo === 'cobertura')
    .sort((x, y) => new Date(y.data).getTime() - new Date(x.data).getTime());
  
  if (reproEvts.length === 0) return null;
  const lastEvt = reproEvts[0];
  const diff = new Date().getTime() - new Date(lastEvt.data + 'T00:00:00').getTime();
  return Math.max(0, Math.floor(diff / 86400000));
}

export interface DietRequirements {
  IMS: number;
  EN: number;
  PB: number;
  Ca: number;
  P: number;
  FDN_min: number;
}

export function calcDieta(dieta: DietItem[], foods: Food[], req: DietRequirements, tipo: 'leite' | 'corte') {
  let MS = 0, ENl = 0, ENm = 0, tPB = 0, FDN = 0, tCa = 0, tP = 0;
  const alerts: { t: 'g' | 'y' | 'r' | 'b', m: string }[] = [];

  dieta.forEach(item => {
    const a = foods.find(f => f.id === item.id);
    if (!a) return;
    const ms = item.qty * a.MS / 100;
    MS += ms;
    ENl += ms * a.ENl;
    ENm += ms * a.ENm;
    tPB += ms * a.PB / 100;
    FDN += ms * a.FDN / 100;
    tCa += ms * a.Ca / 100;
    tP += ms * a.P / 100;
    if (a.id === 'ureia' && (ms / MS) * 100 > 1.0) alerts.push({ t: 'r', m: '⚠️ Ureia >1% da MS! Risco de intoxicação. Reduza imediatamente.' });
  });

  const pctPB = MS > 0 ? (tPB / MS) * 100 : 0;
  const pctFDN = MS > 0 ? (FDN / MS) * 100 : 0;
  const ENforn = tipo === 'leite' ? ENl : ENm;
  const def = req.EN - ENforn;

  if (def > req.EN * 0.10) alerts.push({ t: 'r', m: `🔴 Déficit energético: faltam ${def.toFixed(2)} Mcal. Aumente milho/concentrado energético.` });
  if (def < -req.EN * 0.08) alerts.push({ t: 'y', m: `🟡 Excesso de energia: ${Math.abs(def).toFixed(2)} Mcal acima. Risco de obesidade. Reduza concentrado.` });
  if (tPB < req.PB / 1000 * 0.92) alerts.push({ t: 'r', m: `🔴 Déficit proteico: ${(tPB * 1000).toFixed(0)}g vs ${req.PB.toFixed(0)}g exigido. Aumente farelo de soja.` });
  if (tPB > req.PB / 1000 * 1.25) alerts.push({ t: 'y', m: `🟡 Excesso de proteína. Desperdício e custo elevado. Reduza fontes proteicas.` });
  if (pctFDN < 28 && tipo === 'leite') alerts.push({ t: 'r', m: `🔴 FDN ${pctFDN.toFixed(1)}% < 28%! Risco de acidose ruminal. Aumente volumoso.` });
  
  if (tCa > 0 && tP > 0) {
    const cp = tCa / tP;
    if (cp < 1.2) alerts.push({ t: 'y', m: `🟡 Ca:P = ${cp.toFixed(2)}:1 (mín 1,5:1). Adicione calcário.` });
    if (cp > 5) alerts.push({ t: 'y', m: `🟡 Ca:P = ${cp.toFixed(2)}:1 muito alto. Pode reduzir absorção de P.` });
  }
  if (MS > req.IMS * 1.15) alerts.push({ t: 'y', m: `ℹ️ Dieta ${MS.toFixed(1)}kg MS > estimativa ${req.IMS.toFixed(1)}kg. Possível sobra e desperdício.` });
  if (alerts.length === 0) alerts.push({ t: 'g', m: '✅ Dieta dentro dos parâmetros nutricionais recomendados.' });

  return {
    res: { MS, ENl, ENm, PB: tPB * 1000, FDN, Ca: tCa, P: tP, pctPB, pctFDN, ENlDens: MS > 0 ? ENl / MS : 0 },
    alerts
  };
}
