import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, KeyRound, Lock, Search, Sparkles, User, Vote, XCircle } from 'lucide-react';
import type { PublicConfig } from '../types';
import { apiGetConfig, apiSubmitVote, apiVerifyCode } from '../lib/api';

const VOTER_TOKEN_KEY = 'worten_natal_voter_token_v1';
const VOTED_CHOICES_KEY = 'worten_natal_voted_choices_v1';
const VOTED_NAME_KEY = 'worten_natal_voted_name_v1';
const VOTED_SYNCED_KEY = 'worten_natal_voted_synced_v1';
const ACCESS_CODE_KEY = 'worten_natal_access_code_v1';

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

  // Participation code gate (0599)
  const [verifiedCode, setVerifiedCode] = useState<string>(
    () => sessionStorage.getItem(ACCESS_CODE_KEY) || ''
  );
  const [codeInput, setCodeInput] = useState('');
  const [verifyingCode, setVerifyingCode] = useState(false);

  // Voter identity ("Quem és tu?")
  const [voterName, setVoterName] = useState('');
  const [voterSearch, setVoterSearch] = useState('');
  const [voterDropdownOpen, setVoterDropdownOpen] = useState(false);

  // Category choices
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
  const [submittedName, setSubmittedName] = useState<string>(
    () => localStorage.getItem(VOTED_NAME_KEY) || ''
  );
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced'>(() =>
    localStorage.getItem(VOTED_SYNCED_KEY) === '1' ? 'synced' : 'idle'
  );

  useEffect(() => {
    if (!submittedChoices || !submittedName || syncStatus !== 'idle') return;
    setSyncStatus('syncing');
    const voterToken = getOrCreateVoterToken();
    apiSubmitVote({
      accessCode: sessionStorage.getItem(ACCESS_CODE_KEY) || '0599',
      voterName: submittedName,
      voterToken,
      choices: submittedChoices,
    })
      .then(() => {
        localStorage.setItem(VOTED_SYNCED_KEY, '1');
        setSyncStatus('synced');
      })
      .catch((err) => {
        const msg = err instanceof Error ? err.message : '';
        // Already recorded on server (409)
        if (msg.includes('já submeteu') || msg.includes('Já submeteste')) {
          localStorage.setItem(VOTED_SYNCED_KEY, '1');
          setSyncStatus('synced');
        } else {
          setSyncStatus('idle');
        }
      });
  }, [submittedChoices, submittedName, syncStatus]);

  useEffect(() => {
    apiGetConfig()
      .then((data) => {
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

  const canSubmit = Boolean(voterName) && totalCategories > 0 && answeredCount === totalCategories;

  async function handleVerifyCode(e: React.FormEvent) {
    e.preventDefault();
    if (!codeInput.trim() || verifyingCode) return;

    setVerifyingCode(true);
    setError(null);

    try {
      await apiVerifyCode(codeInput.trim());
      sessionStorage.setItem(ACCESS_CODE_KEY, codeInput.trim());
      setVerifiedCode(codeInput.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Código incorreto.');
    } finally {
      setVerifyingCode(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!config || !canSubmit || submitting) return;

    setSubmitting(true);
    setError(null);

    try {
      const voterToken = getOrCreateVoterToken();
      await apiSubmitVote({
        accessCode: verifiedCode,
        voterName,
        voterToken,
        choices,
      });

      localStorage.setItem(VOTED_CHOICES_KEY, JSON.stringify(choices));
      localStorage.setItem(VOTED_NAME_KEY, voterName);
      localStorage.setItem(VOTED_SYNCED_KEY, '1');
      setSubmittedChoices(choices);
      setSubmittedName(voterName);
      setSyncStatus('synced');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao submeter o voto.');
    } finally {
      setSubmitting(false);
    }
  }

  const filteredVoters = useMemo(() => {
    if (!config) return [];
    const q = voterSearch.toLowerCase();
    return config.collaborators.filter((name) => name.toLowerCase().includes(q));
  }, [config, voterSearch]);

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
            {config?.subtitle ?? 'Elege os 5 colaboradores da loja para o Jantar de Natal!'}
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
              Obrigado{submittedName ? `, ${submittedName}` : ''}! Os vencedores serão revelados no
              Jantar de Natal! 🎄
            </p>
            {syncStatus === 'syncing' && (
              <p className="mt-2 text-xs text-amber-300">A sincronizar o teu voto com o servidor...</p>
            )}
            {syncStatus === 'synced' && (
              <p className="mt-2 text-xs font-medium text-emerald-300">
                ✓ Voto sincronizado com o servidor
              </p>
            )}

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

        {/* Participation Code Gate */}
        {!loading && config && config.isOpen && !submittedChoices && !verifiedCode && (
          <form
            onSubmit={handleVerifyCode}
            className="mx-auto max-w-sm rounded-2xl border border-white/10 bg-white/5 p-6 text-center shadow-xl"
          >
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-600/20 text-red-400">
              <KeyRound className="h-6 w-6" />
            </div>
            <h2 className="text-xl font-bold text-white">Código da Loja</h2>
            <p className="mt-1 text-xs text-neutral-400">
              Introduz o código de participação para iniciar a votação.
            </p>

            <input
              type="text"
              inputMode="numeric"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="Código da loja"
              className="mt-4 w-full rounded-xl border border-white/15 bg-neutral-900 px-4 py-3 text-center text-lg font-bold tracking-widest text-white placeholder-neutral-600 focus:border-red-500 focus:outline-none"
              autoFocus
            />

            {error && (
              <p className="mt-3 rounded-lg border border-red-500/30 bg-red-950/40 px-3 py-2 text-xs text-red-200">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={verifyingCode || !codeInput.trim()}
              className="mt-4 w-full rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-red-600/20 transition hover:bg-red-500 disabled:opacity-50"
            >
              {verifyingCode ? 'A validar...' : 'Entrar na Votação'}
            </button>
          </form>
        )}

        {/* Voting Form */}
        {!loading && config && config.isOpen && !submittedChoices && verifiedCode && (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Step 1: Identify yourself */}
            <div
              className={`rounded-2xl border p-4 transition sm:p-5 ${
                voterName
                  ? 'border-emerald-500/40 bg-emerald-950/15'
                  : 'border-amber-500/40 bg-amber-950/15'
              }`}
            >
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400">
                    <User className="h-3.5 w-3.5" />
                    Identificação obrigatória
                  </span>
                  <h2 className="mt-0.5 text-lg font-bold text-white">Quem és tu?</h2>
                  <p className="text-xs text-neutral-400">
                    Seleciona o teu nome na lista de colaboradores da loja.
                  </p>
                </div>
                {voterName && <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />}
              </div>

              <button
                type="button"
                onClick={() => {
                  setVoterDropdownOpen((o) => !o);
                  setOpenCat(null);
                }}
                className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm transition ${
                  voterName
                    ? 'border-amber-400/50 bg-amber-500/10 font-semibold text-amber-200'
                    : 'border-white/15 bg-neutral-900/80 text-neutral-400 hover:border-white/30'
                }`}
              >
                <span>{voterName || 'Selecionar o teu nome...'}</span>
                <span className="text-xs text-neutral-400">
                  {voterDropdownOpen ? 'Fechar ▲' : 'Selecionar ▼'}
                </span>
              </button>

              {voterDropdownOpen && (
                <div className="mt-2 overflow-hidden rounded-xl border border-white/15 bg-neutral-900 shadow-xl">
                  <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2">
                    <Search className="h-4 w-4 text-neutral-400" />
                    <input
                      type="text"
                      value={voterSearch}
                      onChange={(e) => setVoterSearch(e.target.value)}
                      placeholder="Pesquisar o teu nome..."
                      className="w-full bg-transparent text-sm text-white placeholder-neutral-500 focus:outline-none"
                      autoFocus
                    />
                  </div>
                  <div className="max-h-52 overflow-y-auto p-1.5">
                    {filteredVoters.length === 0 ? (
                      <p className="px-3 py-4 text-center text-xs text-neutral-500">
                        Nenhum colaborador encontrado.
                      </p>
                    ) : (
                      filteredVoters.map((name) => {
                        const isSelected = voterName === name;
                        return (
                          <button
                            key={name}
                            type="button"
                            onClick={() => {
                              setVoterName(name);
                              setVoterDropdownOpen(false);
                              setVoterSearch('');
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
                    {selected && <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />}
                  </div>

                  {/* Selector trigger */}
                  <button
                    type="button"
                    onClick={() => {
                      setOpenCat(isDropdownOpen ? null : cat.id);
                      setVoterDropdownOpen(false);
                    }}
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
              disabled={!canSubmit || submitting}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-red-600 px-6 py-4 text-base font-bold text-white shadow-lg shadow-red-600/25 transition hover:bg-red-500 disabled:cursor-not-allowed disabled:bg-neutral-800 disabled:text-neutral-500 disabled:shadow-none"
            >
              <Vote className="h-5 w-5" />
              {submitting ? 'A submeter voto...' : 'Submeter Voto'}
            </button>
          </form>
        )}

        {/* Footer */}
        <footer className="mt-10 flex items-center justify-center gap-4 border-t border-white/10 pt-6">
          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex items-center gap-1.5 text-xs text-neutral-500 transition hover:text-neutral-300"
          >
            <Lock className="h-3.5 w-3.5" />
            Acesso Restrito
          </button>
          <span className="text-neutral-700">•</span>
          <a
            href="https://lumar.email"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-medium text-neutral-500 transition hover:text-neutral-300"
          >
            Lumar
          </a>
        </footer>
      </div>
    </div>
  );
}
