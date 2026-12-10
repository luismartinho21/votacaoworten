import type { VercelRequest, VercelResponse } from '@vercel/node';
import { isAuthorized, readState, writeState, type Category } from './_store.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (!isAuthorized(req.headers.authorization)) {
    return res.status(401).json({ error: 'Password incorreta.' });
  }

  try {
    const state = await readState();

    if (req.method === 'GET') {
      return res.status(200).json({
        ...state,
        totalVotes: state.votes.length,
      });
    }

    if (req.method === 'PUT') {
      const body = (req.body ?? {}) as Partial<{
        isOpen: boolean;
        title: string;
        subtitle: string;
        categories: Category[];
        collaborators: string[];
      }>;

      if (typeof body.isOpen === 'boolean') {
        state.isOpen = body.isOpen;
      }
      if (typeof body.title === 'string' && body.title.trim()) {
        state.title = body.title.trim();
      }
      if (typeof body.subtitle === 'string') {
        state.subtitle = body.subtitle.trim();
      }
      if (Array.isArray(body.categories) && body.categories.length > 0) {
        state.categories = body.categories
          .filter((c) => c && typeof c.id === 'string' && typeof c.title === 'string' && c.title.trim())
          .map((c) => ({
            id: c.id.trim(),
            title: c.title.trim(),
            emoji: typeof c.emoji === 'string' && c.emoji.trim() ? c.emoji.trim() : '🏆',
            description: typeof c.description === 'string' ? c.description.trim() : '',
          }));
      }
      if (Array.isArray(body.collaborators)) {
        const unique = Array.from(
          new Set(
            body.collaborators
              .map((name) => (typeof name === 'string' ? name.trim() : ''))
              .filter(Boolean)
          )
        ).sort((a, b) => a.localeCompare(b, 'pt'));
        state.collaborators = unique;
      }

      await writeState(state);
      return res.status(200).json({
        ...state,
        totalVotes: state.votes.length,
      });
    }

    if (req.method === 'DELETE') {
      state.votes = [];
      await writeState(state);
      return res.status(200).json({
        ...state,
        totalVotes: 0,
      });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('API /api/admin error:', err);
    return res.status(500).json({ error: 'Erro no servidor.' });
  }
}
