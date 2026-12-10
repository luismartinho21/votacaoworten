import fs from 'node:fs';
import path from 'node:path';

export interface Category {
  id: string;
  title: string;
  emoji: string;
  description: string;
}

export interface VoteRecord {
  id: string;
  voterName: string;
  voterToken: string;
  choices: Record<string, string>;
  createdAt: string;
}

export interface StoreState {
  isOpen: boolean;
  title: string;
  subtitle: string;
  categories: Category[];
  collaborators: string[];
  votes: VoteRecord[];
}

const REDIS_KEY = 'worten_natal_voting_v1';

export const DEFAULT_STATE: StoreState = {
  isOpen: true,
  title: 'Óscares Jantar de Natal',
  subtitle: 'Vota nos 5 Óscares Worten para o Jantar de Natal!',
  categories: [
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
  ],
  collaborators: [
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
  ],
  votes: [],
};

function getRedisConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (url && token) {
    return { url: url.replace(/\/$/, ''), token };
  }
  return null;
}

function getLocalFilePath(): string {
  const cwdPath = path.join(process.cwd(), '.local-votes.json');
  try {
    fs.accessSync(process.cwd(), fs.constants.W_OK);
    return cwdPath;
  } catch {
    return '/tmp/worten-local-votes.json';
  }
}

export async function readState(): Promise<StoreState> {
  const redis = getRedisConfig();
  if (redis) {
    const res = await fetch(redis.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${redis.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(['GET', REDIS_KEY]),
    });
    if (!res.ok) {
      throw new Error(`Redis GET failed: ${res.status}`);
    }
    const data = (await res.json()) as { result: string | null };
    if (!data.result) {
      await writeState(DEFAULT_STATE);
      return structuredClone(DEFAULT_STATE);
    }
    return JSON.parse(data.result) as StoreState;
  }

  const filePath = getLocalFilePath();
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify(DEFAULT_STATE, null, 2), 'utf-8');
    return structuredClone(DEFAULT_STATE);
  }
  const raw = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(raw) as StoreState;
}

export async function writeState(state: StoreState): Promise<void> {
  const redis = getRedisConfig();
  if (redis) {
    const res = await fetch(redis.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${redis.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(['SET', REDIS_KEY, JSON.stringify(state)]),
    });
    if (!res.ok) {
      throw new Error(`Redis SET failed: ${res.status}`);
    }
    return;
  }

  const filePath = getLocalFilePath();
  fs.writeFileSync(filePath, JSON.stringify(state, null, 2), 'utf-8');
}

export function getParticipationCode(): string {
  return process.env.PARTICIPATION_CODE || '0599';
}

export function getAdminPassword(): string {
  return process.env.ADMIN_PASSWORD || 'Benfas599';
}

export function isAuthorized(authHeader?: string | string[]): boolean {
  if (!authHeader || Array.isArray(authHeader)) return false;
  const expected = getAdminPassword();
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  return token.length > 0 && token === expected;
}
