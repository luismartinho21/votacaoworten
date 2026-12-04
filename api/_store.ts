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
  title: 'Prémios Jantar de Natal',
  subtitle: 'Elege os 5 colaboradores da loja para o Jantar de Natal!',
  categories: [
    {
      id: 'mais-bonito',
      title: 'O/A Mais Bonito/a',
      emoji: '✨',
      description: 'Quem ilumina a loja todos os dias',
    },
    {
      id: 'mais-cheiroso',
      title: 'O/A Mais Cheiroso/a',
      emoji: '🌸',
      description: 'Deixa sempre um rasto de perfume por onde passa',
    },
    {
      id: 'mais-divertido',
      title: 'O/A Mais Divertido/a',
      emoji: '😂',
      description: 'Garante sempre a boa disposição da equipa',
    },
    {
      id: 'mais-pontual',
      title: 'O/A Mais Pontual',
      emoji: '⏰',
      description: 'Nunca falha um minuto no turno',
    },
    {
      id: 'espirito-natal',
      title: 'Espírito Natalício',
      emoji: '🎄',
      description: 'Vive o Natal como ninguém na loja',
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
    'Frad',
    'Gonçalo Magalhães',
    'Gonçalo Rosas Cunha',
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
    const res = await fetch(`${redis.url}/get/${REDIS_KEY}`, {
      headers: { Authorization: `Bearer ${redis.token}` },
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
    const res = await fetch(`${redis.url}/set/${REDIS_KEY}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${redis.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(JSON.stringify(state)),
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
