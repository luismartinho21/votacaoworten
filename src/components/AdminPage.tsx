import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Download,
  Eye,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Save,
  Settings,
  Sparkles,
  Trash2,
  Trophy,
  Unlock,
  Users,
} from 'lucide-react';
import type { AdminState, Category } from '../types';

const ADMIN_PASS_KEY = 'worten_natal_admin_pass_v1';

interface AdminPageProps {
  onBack: () => void;
}

type AdminTab = 'results' | 'reveal' | 'config';

export function AdminPage({ onBack }: AdminPageProps) {
  const [password, setPassword] = useState(() => sessionStorage.getItem(ADMIN_PASS_KEY) || '');
  const [inputPassword, setInputPassword] = useState('');
  const [state, setState] = useState<AdminState | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<AdminTab>('results');

  // Config editor state
  const [editTitle, setEditTitle] = useState('');
  const [editSubtitle, setEditSubtitle] = useState('');
  const [editCategories, setEditCategories] = useState<Category[]>([]);
  const [editCollaboratorsText, setEditCollaboratorsText] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);

  // Reveal mode state
  const [revealIndex, setRevealIndex] = useState(0);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  const fetchAdminState = useCallback(async (pwd: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin', {
        headers: { Authorization: `Bearer ${pwd}` },
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          sessionStorage.removeItem(ADMIN_PASS_KEY);
          setPassword('');
          setState(null);
        }
        throw new Error(data.error || 'Erro ao aceder ao painel.');
      }
      sessionStorage.setItem(ADMIN_PASS_KEY, pwd);
      setPassword(pwd);
      setState(data as AdminState);
      setEditTitle(data.title);
      setEditSubtitle(data.subtitle);
      setEditCategories(data.categories);
      setEditCollaboratorsText((data.collaborators as string[]).join('\n'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro de ligação.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (password && !state) {
      fetchAdminState(password);
    }
  }, [password, state, fetchAdminState]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!inputPassword.trim()) return;
    await fetchAdminState(inputPassword.trim());
  }

  function handleLogout() {
    sessionStorage.removeItem(ADMIN_PASS_KEY);
    setPassword('');
    setState(null);
    setInputPassword('');
  }

  async function handleToggleOpen() {
    if (!state || !password) return;
    setNotice(null);
    setError(null);
    try {
      const res = await fetch('/api/admin', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${password}`,
        },
        body: JSON.stringify({ isOpen: !state.isOpen }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao atualizar estado.');
      setState(data as AdminState);
      setNotice(data.isOpen ? 'Votação aberta!' : 'Votação encerrada!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar.');
    }
  }

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    if (!password) return;
    setSavingConfig(true);
    setNotice(null);
    setError(null);

    const collaborators = editCollaboratorsText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      const res = await fetch('/api/admin', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${password}`,
        },
        body: JSON.stringify({
          title: editTitle,
          subtitle: editSubtitle,
          categories: editCategories,
          collaborators,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao guardar configuração.');
      setState(data as AdminState);
      setEditCategories(data.categories);
      setEditCollaboratorsText((data.collaborators as string[]).join('\n'));
      setNotice('Configuração guardada com sucesso!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao guardar.');
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleClearVotes() {
    if (!password) return;
    const confirmed = window.confirm(
      'Tens a certeza que queres apagar TODOS os votos registados? Esta ação não pode ser desfeita.'
    );
    if (!confirmed) return;

    setNotice(null);
    setError(null);
    try {
      const res = await fetch('/api/admin', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${password}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao limpar votos.');
      setState(data as AdminState);
      setNotice('Todos os votos foram apagados.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao limpar votos.');
    }
  }

  const rankings = useMemo(() => {
    if (!state) return {};
    const result: Record<string, { name: string; count: number; pct: number }[]> = {};
    const total = state.votes.length;

    for (const cat of state.categories) {
      const counts = new Map<string, number>();
      for (const vote of state.votes) {
        const chosen = vote.choices[cat.id];
        if (chosen) {
          counts.set(chosen, (counts.get(chosen) || 0) + 1);
        }
      }
      const list = Array.from(counts.entries())
        .map(([name, count]) => ({
          name,
          count,
          pct: total > 0 ? Math.round((count / total) * 100) : 0,
        }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'pt'));
      result[cat.id] = list;
    }

    return result;
  }, [state]);

  function handleExportCsv() {
    if (!state) return;
    const headers = ['Data', 'Votante', ...state.categories.map((c) => c.title)];
    const rows = state.votes.map((v) => [
      new Date(v.createdAt).toLocaleString('pt-PT'),
      v.voterName || '',
      ...state.categories.map((c) => v.choices[c.id] || ''),
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(';'))
      .join('\n');

    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resultados-votacao-natal-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!state) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-neutral-950 via-red-950/20 to-neutral-950 px-4">
        <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-neutral-900/90 p-6 shadow-2xl">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-600/20 text-red-400">
              <Lock className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-white">Acesso Restrito</h1>
            <p className="mt-1 text-xs text-neutral-400">
              Introduz a password para acompanhar os resultados e gerir a votação.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <input
              type="password"
              value={inputPassword}
              onChange={(e) => setInputPassword(e.target.value)}
              placeholder="Password de acesso"
              className="w-full rounded-xl border border-white/15 bg-neutral-950 px-4 py-3 text-sm text-white placeholder-neutral-500 focus:border-red-500 focus:outline-none"
              autoFocus
            />

            {error && (
              <p className="rounded-lg border border-red-500/30 bg-red-950/40 px-3 py-2 text-xs text-red-200">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-red-500 disabled:opacity-50"
            >
              {loading ? 'A entrar...' : 'Entrar'}
            </button>
          </form>

          <button
            type="button"
            onClick={onBack}
            className="mt-4 flex w-full items-center justify-center gap-1.5 text-xs text-neutral-400 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar à página de votação
          </button>
        </div>
      </div>
    );
  }

  const currentRevealCat = state.categories[revealIndex];
  const currentRevealRanking = currentRevealCat ? rankings[currentRevealCat.id] || [] : [];

  return (
    <div className="min-h-screen bg-neutral-950 text-white">
      <div className="mx-auto max-w-4xl px-4 py-6 sm:py-8">
        {/* Top bar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <button
              type="button"
              onClick={onBack}
              className="mb-1 inline-flex items-center gap-1 text-xs text-neutral-400 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Voltar à Votação
            </button>
            <h1 className="text-2xl font-extrabold text-white">Painel Restrito • Votação Natal</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleOpen}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                state.isOpen
                  ? 'bg-emerald-600/20 text-emerald-300 ring-1 ring-emerald-500/40 hover:bg-emerald-600/30'
                  : 'bg-amber-600/20 text-amber-300 ring-1 ring-amber-500/40 hover:bg-amber-600/30'
              }`}
            >
              {state.isOpen ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              {state.isOpen ? 'Votação Aberta' : 'Votação Encerrada'}
            </button>

            <button
              type="button"
              onClick={() => fetchAdminState(password)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-neutral-200 hover:bg-white/10"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Atualizar
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-neutral-400 hover:bg-white/10 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sair
            </button>
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs text-neutral-400">Total de Votos</p>
            <p className="mt-1 text-3xl font-extrabold text-amber-400">{state.totalVotes}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs text-neutral-400">Categorias</p>
            <p className="mt-1 text-3xl font-extrabold text-white">{state.categories.length}</p>
          </div>
          <div className="col-span-2 rounded-2xl border border-white/10 bg-white/5 p-4 sm:col-span-1">
            <p className="text-xs text-neutral-400">Colaboradores na Lista</p>
            <p className="mt-1 text-3xl font-extrabold text-white">{state.collaborators.length}</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="mb-6 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('results')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
              tab === 'results'
                ? 'bg-red-600 text-white'
                : 'bg-white/5 text-neutral-300 hover:bg-white/10'
            }`}
          >
            <Trophy className="h-4 w-4" />
            Resultados
          </button>
          <button
            type="button"
            onClick={() => setTab('reveal')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
              tab === 'reveal'
                ? 'bg-amber-500 text-neutral-950'
                : 'bg-white/5 text-neutral-300 hover:bg-white/10'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            Modo Revelação (Jantar)
          </button>
          <button
            type="button"
            onClick={() => setTab('config')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
              tab === 'config'
                ? 'bg-red-600 text-white'
                : 'bg-white/5 text-neutral-300 hover:bg-white/10'
            }`}
          >
            <Settings className="h-4 w-4" />
            Configurar
          </button>
        </div>

        {notice && (
          <div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-200">
            {notice}
          </div>
        )}
        {error && (
          <div className="mb-4 rounded-xl border border-red-500/30 bg-red-950/40 px-4 py-3 text-sm text-red-200">
            {error}
          </div>
        )}

        {/* TAB: RESULTS */}
        {tab === 'results' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={state.totalVotes === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-semibold text-neutral-200 hover:bg-white/10 disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                Exportar CSV
              </button>
              <button
                type="button"
                onClick={handleClearVotes}
                disabled={state.totalVotes === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-950/30 px-3.5 py-2 text-xs font-semibold text-red-300 hover:bg-red-950/60 disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Limpar Votos
              </button>
            </div>

            {state.categories.map((cat) => {
              const list = rankings[cat.id] || [];
              const leader = list[0];
              return (
                <div
                  key={cat.id}
                  className="rounded-2xl border border-white/10 bg-white/5 p-5"
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-white">
                        {cat.emoji} {cat.title}
                      </h2>
                      {cat.description && (
                        <p className="text-xs text-neutral-400">{cat.description}</p>
                      )}
                    </div>
                    {leader && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-300 ring-1 ring-amber-400/30">
                        <Trophy className="h-3.5 w-3.5" />
                        1.º {leader.name} ({leader.count})
                      </span>
                    )}
                  </div>

                  {list.length === 0 ? (
                    <p className="text-sm text-neutral-500">Ainda sem votos nesta categoria.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {list.map((item, idx) => (
                        <div key={item.name}>
                          <div className="mb-1 flex items-center justify-between text-sm">
                            <span className={idx === 0 ? 'font-bold text-amber-300' : 'text-neutral-200'}>
                              {idx + 1}.º {item.name}
                            </span>
                            <span className="text-xs text-neutral-400">
                              {item.count} {item.count === 1 ? 'voto' : 'votos'} ({item.pct}%)
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                            <div
                              className={`h-full rounded-full ${
                                idx === 0
                                  ? 'bg-gradient-to-r from-amber-400 to-yellow-300'
                                  : 'bg-red-600/80'
                              }`}
                              style={{ width: `${item.pct}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* TAB: REVEAL MODE */}
        {tab === 'reveal' && currentRevealCat && (
          <div className="rounded-3xl border border-amber-500/30 bg-gradient-to-b from-red-950/40 via-neutral-900 to-neutral-950 p-6 text-center sm:p-10">
            <p className="text-xs font-bold tracking-widest text-amber-400 uppercase">
              Categoria {revealIndex + 1} de {state.categories.length}
            </p>
            <div className="mt-4 text-6xl">{currentRevealCat.emoji}</div>
            <h2 className="mt-3 text-3xl font-extrabold text-white sm:text-4xl">
              {currentRevealCat.title}
            </h2>
            {currentRevealCat.description && (
              <p className="mt-2 text-sm text-neutral-300">{currentRevealCat.description}</p>
            )}

            <div className="my-8">
              {revealedIds[currentRevealCat.id] ? (
                currentRevealRanking.length > 0 ? (
                  <div className="mx-auto max-w-md rounded-2xl border border-amber-400/50 bg-amber-500/15 p-6 shadow-xl">
                    <p className="text-xs font-semibold tracking-wider text-amber-300 uppercase">
                      Vencedor/a 🏆
                    </p>
                    <p className="mt-2 text-3xl font-black text-white sm:text-4xl">
                      {currentRevealRanking[0].name}
                    </p>
                    <p className="mt-2 text-sm text-amber-200">
                      {currentRevealRanking[0].count}{' '}
                      {currentRevealRanking[0].count === 1 ? 'voto' : 'votos'} (
                      {currentRevealRanking[0].pct}%)
                    </p>
                  </div>
                ) : (
                  <p className="text-neutral-400">Sem votos nesta categoria.</p>
                )
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    setRevealedIds((prev) => ({ ...prev, [currentRevealCat.id]: true }))
                  }
                  className="inline-flex items-center gap-2 rounded-2xl bg-amber-400 px-8 py-4 text-lg font-extrabold text-neutral-950 shadow-lg shadow-amber-400/20 transition hover:bg-amber-300"
                >
                  <Eye className="h-5 w-5" />
                  Revelar Vencedor
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 pt-4">
              <button
                type="button"
                disabled={revealIndex === 0}
                onClick={() => setRevealIndex((i) => Math.max(0, i - 1))}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10 disabled:opacity-30"
              >
                ← Anterior
              </button>
              <button
                type="button"
                disabled={revealIndex >= state.categories.length - 1}
                onClick={() =>
                  setRevealIndex((i) => Math.min(state.categories.length - 1, i + 1))
                }
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10 disabled:opacity-30"
              >
                Próxima →
              </button>
            </div>
          </div>
        )}

        {/* TAB: CONFIG */}
        {tab === 'config' && (
          <form onSubmit={handleSaveConfig} className="space-y-6">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5 space-y-4">
              <h2 className="text-lg font-bold text-white">Título da Votação</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-neutral-400">Título</label>
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-neutral-900 px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-neutral-400">Subtítulo</label>
                  <input
                    type="text"
                    value={editSubtitle}
                    onChange={(e) => setEditSubtitle(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-neutral-900 px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/5 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-white">Categorias ({editCategories.length})</h2>
                <button
                  type="button"
                  onClick={() =>
                    setEditCategories((prev) => [
                      ...prev,
                      {
                        id: `cat-${Date.now()}`,
                        title: 'Nova Categoria',
                        emoji: '🏆',
                        description: '',
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Adicionar
                </button>
              </div>

              <div className="space-y-3">
                {editCategories.map((cat, idx) => (
                  <div
                    key={cat.id}
                    className="grid gap-2 rounded-xl border border-white/10 bg-neutral-900/70 p-3 sm:grid-cols-[64px_1fr_1fr_auto]"
                  >
                    <input
                      type="text"
                      value={cat.emoji}
                      onChange={(e) =>
                        setEditCategories((prev) =>
                          prev.map((c, i) => (i === idx ? { ...c, emoji: e.target.value } : c))
                        )
                      }
                      className="rounded-lg border border-white/15 bg-neutral-950 px-2 py-2 text-center text-lg focus:border-red-500 focus:outline-none"
                      aria-label="Emoji"
                    />
                    <input
                      type="text"
                      value={cat.title}
                      onChange={(e) =>
                        setEditCategories((prev) =>
                          prev.map((c, i) => (i === idx ? { ...c, title: e.target.value } : c))
                        )
                      }
                      placeholder="Nome da categoria"
                      className="rounded-lg border border-white/15 bg-neutral-950 px-3 py-2 text-sm text-white focus:border-red-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={cat.description}
                      onChange={(e) =>
                        setEditCategories((prev) =>
                          prev.map((c, i) =>
                            i === idx ? { ...c, description: e.target.value } : c
                          )
                        )
                      }
                      placeholder="Descrição curta (opcional)"
                      className="rounded-lg border border-white/15 bg-neutral-950 px-3 py-2 text-sm text-neutral-300 focus:border-red-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={editCategories.length <= 1}
                      onClick={() =>
                        setEditCategories((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="rounded-lg border border-red-500/20 bg-red-950/30 p-2 text-red-400 hover:bg-red-950/60 disabled:opacity-30"
                      title="Remover categoria"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/5 p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-red-400" />
                <h2 className="text-lg font-bold text-white">Colaboradores da Loja</h2>
              </div>
              <p className="text-xs text-neutral-400">
                Escreve ou cola um nome por linha. A lista é ordenada automaticamente por ordem
                alfabética.
              </p>
              <textarea
                rows={10}
                value={editCollaboratorsText}
                onChange={(e) => setEditCollaboratorsText(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-neutral-900 p-3.5 font-mono text-sm text-white focus:border-red-500 focus:outline-none"
                placeholder="Ana Silva&#10;Bruno Costa&#10;..."
              />
            </div>

            <button
              type="submit"
              disabled={savingConfig}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-red-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-red-600/20 transition hover:bg-red-500 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {savingConfig ? 'A guardar...' : 'Guardar Alterações'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
