import type { AdminState, Category, PublicConfig, VoteRecord } from '../types';

const FALLBACK_STORAGE_KEY = 'worten_natal_static_preview_v2';
const PARTICIPATION_CODE = '0599';
const ADMIN_PASSWORD = 'Benfas599';

const DEFAULT_CATEGORIES: Category[] = [
  {
    id: 'mais-proativo',
    title: 'Mais Proativo',
    emoji: '🏆',
    description: 'Sempre pronto a ajudar e a tomar iniciativa na loja',
  },
  {
    id: 'mais-simpatico',
    title: 'Mais Simpático',
    emoji: '🏆',
    description: 'Recebe todos com um sorriso e boa energia',
  },
  {
    id: 'melhor-colega',
    title: 'Melhor Colega de Equipa',
    emoji: '🏆',
    description: 'Espírito de equipa incansável em qualquer turno',
  },
  {
    id: 'mais-comunicativo',
    title: 'Mais Comunicativo',
    emoji: '🏆',
    description: 'Nunca lhe falta conversa com colegas e clientes',
  },
  {
    id: 'mais-divertido',
    title: 'Mais Divertido',
    emoji: '🏆',
    description: 'Garante sempre as melhores gargalhadas da loja',
  },
];

const DEFAULT_COLLABORATORS: string[] = [
  'Amorim',
  'André',
  'André Coelho',
  'André Sampaio',
  'Ângela',
  'Ap Caloiro',
  'Basílio Barbosa',
  'Bruna Melo',
  'Bruno Duarte',
  'Carmen Barros',
  'Diogo',
  'Diogo Viana',
  'Eduardo',
  'Ferraz',
  'Frederico',
  'Gonçalo Magalhães',
  'Gonçalo Rosas',
  'Gonçalo Silva',
  'Inês Maciel',
  'João Araújo',
  'Juliana',
  'Kevin',
  'Luana',
  'Martinho Lopes',
  'Mauro Viana',
  'Pedro Queirós',
  'Ricardo Baptista',
  'Rosa Sousa',
  'Sara Meireles',
  'Sara Silva',
  'Tânia',
  'Violeta',
];

interface LocalStore {
  isOpen: boolean;
  title: string;
  subtitle: string;
  categories: Category[];
  collaborators: string[];
  votes: VoteRecord[];
}

function readLocalStore(): LocalStore {
  try {
    const raw = localStorage.getItem(FALLBACK_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as LocalStore;
  } catch {
    // ignore
  }
  const initial: LocalStore = {
    isOpen: true,
    title: 'Óscares Jantar de Natal',
    subtitle: 'Vota nos 5 Óscares Worten para o Jantar de Natal!',
    categories: DEFAULT_CATEGORIES,
    collaborators: DEFAULT_COLLABORATORS,
    votes: [],
  };
  localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(initial));
  return initial;
}

function writeLocalStore(store: LocalStore) {
  localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(store));
}

function isStaticDemoHost(): boolean {
  return typeof window !== 'undefined' && window.location.hostname.endsWith('github.io');
}

async function tryApiFetch(url: string, init?: RequestInit): Promise<Response | null> {
  if (isStaticDemoHost()) {
    return null;
  }
  const res = await fetch(url, init);
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) {
    throw new Error(`A API devolveu uma resposta inválida (${res.status}). Verifica o deploy na Vercel.`);
  }
  return res;
}

export async function apiGetConfig(): Promise<PublicConfig> {
  const res = await tryApiFetch('/api/config');
  if (res) {
    if (!res.ok) throw new Error('Falha ao carregar a votação.');
    return (await res.json()) as PublicConfig;
  }
  const store = readLocalStore();
  return {
    isOpen: store.isOpen,
    title: store.title,
    subtitle: store.subtitle,
    categories: store.categories,
    collaborators: store.collaborators,
    totalVotes: store.votes.length,
  };
}

export async function apiVerifyCode(accessCode: string): Promise<void> {
  const res = await tryApiFetch('/api/vote', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ verifyCodeOnly: true, accessCode }),
  });
  if (res) {
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Código incorreto.');
    return;
  }
  if (accessCode.trim() !== PARTICIPATION_CODE) {
    throw new Error('Código de participação incorreto.');
  }
}

export async function apiSubmitVote(payload: {
  accessCode: string;
  voterName: string;
  voterToken: string;
  choices: Record<string, string>;
}): Promise<void> {
  const res = await tryApiFetch('/api/vote', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (res) {
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Não foi possível submeter o voto.');
    return;
  }
  if (payload.accessCode.trim() !== PARTICIPATION_CODE) {
    throw new Error('Código de participação incorreto.');
  }
  const store = readLocalStore();
  if (!store.isOpen) throw new Error('A votação já foi encerrada.');
  if (store.votes.some((v) => v.voterName === payload.voterName)) {
    throw new Error(`${payload.voterName} já submeteu o seu voto.`);
  }
  store.votes.push({
    id: `${Date.now()}`,
    voterName: payload.voterName,
    voterToken: payload.voterToken,
    choices: payload.choices,
    createdAt: new Date().toISOString(),
  });
  writeLocalStore(store);
}

export async function apiAdminGet(password: string): Promise<AdminState> {
  const res = await tryApiFetch('/api/admin', {
    headers: { Authorization: `Bearer ${password}` },
  });
  if (res) {
    const data = await res.json();
    if (!res.ok) {
      const err = new Error(data.error || 'Erro ao aceder ao painel.') as Error & { status?: number };
      err.status = res.status;
      throw err;
    }
    return data as AdminState;
  }
  if (password !== ADMIN_PASSWORD) {
    const err = new Error('Password incorreta.') as Error & { status?: number };
    err.status = 401;
    throw err;
  }
  const store = readLocalStore();
  return { ...store, totalVotes: store.votes.length };
}

export async function apiAdminUpdate(
  password: string,
  body: Partial<{
    isOpen: boolean;
    title: string;
    subtitle: string;
    categories: Category[];
    collaborators: string[];
  }>
): Promise<AdminState> {
  const res = await tryApiFetch('/api/admin', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${password}`,
    },
    body: JSON.stringify(body),
  });
  if (res) {
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Erro ao guardar.');
    return data as AdminState;
  }
  if (password !== ADMIN_PASSWORD) throw new Error('Password incorreta.');
  const store = readLocalStore();
  if (typeof body.isOpen === 'boolean') store.isOpen = body.isOpen;
  if (typeof body.title === 'string' && body.title.trim()) store.title = body.title.trim();
  if (typeof body.subtitle === 'string') store.subtitle = body.subtitle.trim();
  if (Array.isArray(body.categories) && body.categories.length > 0) {
    store.categories = body.categories;
  }
  if (Array.isArray(body.collaborators)) {
    store.collaborators = Array.from(new Set(body.collaborators.filter(Boolean))).sort((a, b) =>
      a.localeCompare(b, 'pt')
    );
  }
  writeLocalStore(store);
  return { ...store, totalVotes: store.votes.length };
}

export async function apiAdminClearVotes(password: string): Promise<AdminState> {
  const res = await tryApiFetch('/api/admin', {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${password}` },
  });
  if (res) {
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Erro ao limpar votos.');
    return data as AdminState;
  }
  if (password !== ADMIN_PASSWORD) throw new Error('Password incorreta.');
  const store = readLocalStore();
  store.votes = [];
  writeLocalStore(store);
  return { ...store, totalVotes: 0 };
}
