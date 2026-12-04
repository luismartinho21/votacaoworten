import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'node:crypto';
import { readState, writeState } from './_store.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { voterToken, choices } = (req.body ?? {}) as {
      voterToken?: string;
      choices?: Record<string, string>;
    };

    if (!voterToken || typeof voterToken !== 'string' || voterToken.length < 8) {
      return res.status(400).json({ error: 'Identificador de voto inválido.' });
    }

    if (!choices || typeof choices !== 'object') {
      return res.status(400).json({ error: 'Escolhas inválidas.' });
    }

    const state = await readState();

    if (!state.isOpen) {
      return res.status(403).json({ error: 'A votação já foi encerrada.' });
    }

    if (state.votes.some((v) => v.voterToken === voterToken)) {
      return res.status(409).json({ error: 'Já submeteste o teu voto neste dispositivo.' });
    }

    const validCollaborators = new Set(state.collaborators);
    const sanitizedChoices: Record<string, string> = {};

    for (const cat of state.categories) {
      const selected = choices[cat.id];
      if (!selected || !validCollaborators.has(selected)) {
        return res.status(400).json({
          error: `Seleciona um colaborador válido para "${cat.title}".`,
        });
      }
      sanitizedChoices[cat.id] = selected;
    }

    state.votes.push({
      id: crypto.randomUUID(),
      voterToken,
      choices: sanitizedChoices,
      createdAt: new Date().toISOString(),
    });

    await writeState(state);

    return res.status(200).json({
      ok: true,
      totalVotes: state.votes.length,
    });
  } catch (err) {
    console.error('POST /api/vote error:', err);
    return res.status(500).json({ error: 'Erro ao registar o voto.' });
  }
}
