import type { VercelRequest, VercelResponse } from '@vercel/node';
import { readState } from './_store.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const state = await readState();
    return res.status(200).json({
      isOpen: state.isOpen,
      title: state.title,
      subtitle: state.subtitle,
      categories: state.categories,
      collaborators: state.collaborators,
      totalVotes: state.votes.length,
    });
  } catch (err) {
    console.error('GET /api/config error:', err);
    return res.status(500).json({ error: 'Erro ao carregar configuração.' });
  }
}
