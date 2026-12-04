import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Lock, Search, Sparkles, Vote, XCircle } from 'lucide-react';
import type { PublicConfig } from '../types';

const VOTER_TOKEN_KEY = 'worten_natal_voter_token_v1';
const VOTED_CHOICES_KEY = 'worten_natal_voted_choices_v1';

function getOrCreateVoterToken(): string {
  let token = localStorage.getItem(VOTER_TOKEN_KEY);
  if (!token) {
    token =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(VOTER_TOKEN_KEY, token);
  }
  return token;
}

interface VotingPageProps {
  onOpenAdmin: () => void;
}

export function VotingPage({ onOpenAdmin }: VotingPageProps) {
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [searchByCat, setSearchByCat] = useState<Record<string, string>>({});
  const [openCat, setOpenCat] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedChoices, setSubmittedChoices] = useState<Record<string, string> | null>(() => {
    try {
      const saved = localStorage.getItem(VOTED_CHOICES_KEY);
      return saved ? (JSON.parse(saved) as Record<string, string>) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    fetch('/api/config')
      .then((r) => {
        if (!r.ok) throw new Error('Falha ao carregar a votação.');
        return r.json();
      })
      .then((data: PublicConfig) => {
        setConfig(data);
        setLoading(false);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Erro ao carregar.');
        setLoading(false);
      });
  }, []);

  const totalCategories = config?.categories.length ?? 0;
  const answeredCount = useMemo(() => {
    if (!config) return 0;
    return config.categories.filter((c) => Boolean(choices[c.id])).length;
  }, [config, choices]);

  const allAnswered = totalCategories > 0 && answeredCount === totalCategories;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!config || !allAnswered || submitting) return;

    setSubmitting(true);
    setError(null);

    try {
      const voterToken = getOrCreateVoterToken();
      const res = await fetch('/api/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voterToken, choices }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Não foi possível submeter o voto.');
      }

      localStorage.setItem(VOTED_CHOICES_KEY, JSON.stringify(choices));
      setSubmittedChoices(choices);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao submeter o voto.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-neutral-950 via-red-950/30 to-neutral-950 text-white">
      <div className="mx-auto max-w-xl px-4 py-8 sm:py-12">
        {/* Header */}
        <header className="mb-8 text-center">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-red-500/30 bg-red-600/15 px-3.5 py-1 text-xs font-semibold tracking-wide text-red-300 uppercase">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            Jantar de Natal • Worten
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            {config?.title ?? 'Prémios Jantar de Natal'}
          </h1>
          <p className="mt-2 text-sm text-neutral-300 sm:text-base">
            {config?.subtitle ?? 'Vota nos teus colegas da loja nas 5 categorias!'}
          </p>
        </header>

        {loading && (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-8 text-center text-neutral-300">
            A carregar votação...
          </div>
        )}

        {!loading && error && !config && (
          <div className="rounded-2xl border border-red-500/30 bg-red-950/40 p-6 text-center text-red-200">
            {error}
          </div>
        )}

        {!loading && config && !config.isOpen && !submittedChoices && (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-950/30 p-8 text-center">
            <XCircle className="mx-auto mb-3 h-12 w-12 text-amber-400" />
            <h2 className="text-xl font-bold text-white">Votação Encerrada</h2>
            <p className="mt-2 text-sm text-neutral-300">
              As votações já fecharam. Os vencedores serão revelados no Jantar de Natal!
            </p>
          </div>
        )}

        {!loading && config && submittedChoices && (
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/25 p-6 text-center sm:p-8">
            <CheckCircle2 className="mx-auto mb-3 h-14 w-14 text-emerald-400" />
            <h2 className="text-2xl font-bold text-white">Voto Registado!</h2>
            <p className="mt-2 text-sm text-neutral-300">
              Obrigado por participares. Os vencedores serão revelados no Jantar de Natal! 🎄
            </p>

            <div className="mt-6 space-y-2 text-left">
              <p className="text-xs font-semibold tracking-wider text-neutral-400 uppercase">
                As tuas escolhas
              </p>
              {config.categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm"
                >
                  <span className="text-neutral-300">
                    {cat.emoji} {cat.title}
                  </span>
                  <span className="font-semibold text-amber-300">
                    {submittedChoices[cat.id] ?? '—'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {!loading && config && config.isOpen && !submittedChoices && (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Progress */}
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="mb-2 flex items-center justify-between text-xs font-medium text-neutral-300">
                <span>Progresso da votação</span>
                <span className="font-bold text-amber-300">
                  {answeredCount} / {totalCategories}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-red-600 to-amber-400 transition-all duration-300"
                  style={{
                    width: `${totalCategories > 0 ? (answeredCount / totalCategories) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>

            {config.categories.map((cat, index) => {
              const selected = choices[cat.id] || '';
              const isDropdownOpen = openCat === cat.id;
              const query = (searchByCat[cat.id] || '').toLowerCase();
              const filtered = config.collaborators.filter((name) =>
                name.toLowerCase().includes(query)
              );

              return (
                <div
                  key={cat.id}
                  className={`rounded-2xl border p-4 transition sm:p-5 ${
                    selected
                      ? 'border-emerald-500/40 bg-emerald-950/15'
                      : 'border-white/10 bg-white/5'
                  }`}
                >
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div>
                      <span className="text-xs font-semibold text-red-400">
                        Categoria {index + 1} de {totalCategories}
                      </span>
                      <h2 className="mt-0.5 text-lg font-bold text-white">
                        {cat.emoji} {cat.title}
                      </h2>
                      {cat.description && (
                        <p className="text-xs text-neutral-400">{cat.description}</p>
                      )}
                    </div>
                    {selected && (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                    )}
                  </div>

                  {/* Selector trigger */}
                  <button
                    type="button"
                    onClick={() => setOpenCat(isDropdownOpen ? null : cat.id)}
                    className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm transition ${
                      selected
                        ? 'border-amber-400/50 bg-amber-500/10 font-semibold text-amber-200'
                        : 'border-white/15 bg-neutral-900/80 text-neutral-400 hover:border-white/30'
                    }`}
                  >
                    <span>{selected || 'Escolher colaborador...'}</span>
                    <span className="text-xs text-neutral-400">
                      {isDropdownOpen ? 'Fechar ▲' : 'Selecionar ▼'}
                    </span>
                  </button>

                  {/* Searchable dropdown list */}
                  {isDropdownOpen && (
                    <div className="mt-2 overflow-hidden rounded-xl border border-white/15 bg-neutral-900 shadow-xl">
                      <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2">
                        <Search className="h-4 w-4 text-neutral-400" />
                        <input
                          type="text"
                          value={searchByCat[cat.id] || ''}
                          onChange={(e) =>
                            setSearchByCat((prev) => ({
                              ...prev,
                              [cat.id]: e.target.value,
                            }))
                          }
                          placeholder="Pesquisar nome..."
                          className="w-full bg-transparent text-sm text-white placeholder-neutral-500 focus:outline-none"
                          autoFocus
                        />
                      </div>
                      <div className="max-h-52 overflow-y-auto p-1.5">
                        {filtered.length === 0 ? (
                          <p className="px-3 py-4 text-center text-xs text-neutral-500">
                            Nenhum colaborador encontrado.
                          </p>
                        ) : (
                          filtered.map((name) => {
                            const isSelected = selected === name;
                            return (
                              <button
                                key={name}
                                type="button"
                                onClick={() => {
                                  setChoices((prev) => ({ ...prev, [cat.id]: name }));
                                  setOpenCat(null);
                                  setSearchByCat((prev) => ({ ...prev, [cat.id]: '' }));
                                }}
                                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition ${
                                  isSelected
                                    ? 'bg-red-600 font-semibold text-white'
                                    : 'text-neutral-200 hover:bg-white/10'
                                }`}
                              >
                                <span>{name}</span>
                                {isSelected && <CheckCircle2 className="h-4 w-4" />}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {error && (
              <div className="rounded-xl border border-red-500/40 bg-red-950/50 px-4 py-3 text-sm text-red-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={!allAnswered || submitting}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-red-600 px-6 py-4 text-base font-bold text-white shadow-lg shadow-red-600/25 transition hover:bg-red-500 disabled:cursor-not-allowed disabled:bg-neutral-800 disabled:text-neutral-500 disabled:shadow-none"
            >
              <Vote className="h-5 w-5" />
              {submitting ? 'A submeter voto...' : 'Submeter Voto'}
            </button>
          </form>
        )}

        {/* Footer */}
        <footer className="mt-10 flex items-center justify-center border-t border-white/10 pt-6">
          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex items-center gap-1.5 text-xs text-neutral-500 transition hover:text-neutral-300"
          >
            <Lock className="h-3.5 w-3.5" />
            Acesso Restrito
          </button>
        </footer>
      </div>
    </div>
  );
}
