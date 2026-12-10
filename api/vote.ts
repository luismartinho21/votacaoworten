import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'node:crypto';
import { getParticipationCode, readState, writeState } from './_store.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { verifyCodeOnly, accessCode, voterName, voterToken, choices } = (req.body ?? {}) as {
      verifyCodeOnly?: boolean;
      accessCode?: string;
      voterName?: string;
      voterToken?: string;
      choices?: Record<string, string>;
    };

    const expectedCode = getParticipationCode();
    if (!accessCode || accessCode.trim() !== expectedCode) {
      return res.status(401).json({ error: 'Código de participação incorreto.' });
    }

    if (verifyCodeOnly) {
      return res.status(200).json({ ok: true });
    }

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

    const validCollaborators = new Set(state.collaborators);
    if (!voterName || typeof voterName !== 'string' || !validCollaborators.has(voterName)) {
      return res.status(400).json({ error: 'Seleciona o teu nome na lista de colaboradores.' });
    }

    if (state.votes.some((v) => v.voterName === voterName)) {
      return res.status(409).json({ error: `${voterName} já submeteu o seu voto.` });
    }

    if (state.votes.some((v) => v.voterToken === voterToken)) {
      return res.status(409).json({ error: 'Já submeteste o teu voto neste dispositivo.' });
    }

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
      voterName,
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
