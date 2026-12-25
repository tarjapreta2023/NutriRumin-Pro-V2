export interface Food {
  id: string;
  nome: string;
  cat: 'volumoso' | 'conc_ener' | 'conc_prot' | 'subproduto' | 'mineral';
  icon: string;
  isGoogle?: boolean;
  isReference?: boolean;
  MS: number;
  PB: number;
  FDN: number;
  FDA: number;
  EM: number;
  ENl: number;
  ENm: number;
  ENg: number;
  Ca: number;
  P: number;
  preco: number;
  max_pct?: number;
}

export interface DietItem {
  id: string;
  qty: number;
}

export interface Event {
  id: string;
  tipo: string;
  data: string;
  dados?: any;
  resp?: string;
  obs?: string;
}

export interface Production {
  mes: string;
  val: number;
}

export interface Animal {
  id: string;
  brinco: string;
  nome: string;
  tipo: 'leite' | 'corte' | 'dupla';
  raca: string;
  nasc: string;
  sexo: 'femea' | 'macho' | 'macho_cast';
  peso: number;
  status: 'lactando' | 'seca' | 'prenhe' | 'recria' | 'descarte' | 'engorda' | 'terminacao' | 'cria';
  ecc: number;
  producao: number;
  gmd?: number;
  metaProducao?: number;
  metaGmd?: number;
  partos: number;
  pedigree: string;
  obs: string;
  lote?: string;
  imagensECC?: string[];
  fotoUrl?: string; // New field
  eventos: Event[];
  producoes: Production[];
}
