import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudUpload,
  Database,
  Download,
  HardDrive,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { exportAppDataToJsonFile, parseImportedJson } from '../../lib/storage';
import { formatSupabaseError, supabase, supabaseDiagnostics } from '../../lib/supabase';
import { Modal } from '../ui/Modal';

export function SyncBackupPanel() {
  const {
    data,
    isCloudAvailable,
    user,
    syncStatus,
    syncError,
    lastSyncedAt,
    initialPullDone,
    syncNow,
    pullFromCloudNow,
    pushToCloudNow,
    loadDemoDataset,
    clearAllData,
    importFullData,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const [authErr, setAuthErr] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [manualSyncMsg, setManualSyncMsg] = useState<string | null>(null);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [confirmPushOpen, setConfirmPushOpen] = useState(false);

  const flashSyncMsg = (msg: string) => {
    setManualSyncMsg(msg);
    window.setTimeout(() => setManualSyncMsg(null), 4000);
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !email.trim()) return;
    setAuthLoading(true);
    setAuthMsg(null);
    setAuthErr(null);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setAuthErr(formatSupabaseError(error));
      } else {
        setPassword('');
        setAuthMsg('Sessão iniciada! A puxar dados da nuvem...');
      }
    } catch (err: unknown) {
      setAuthErr(formatSupabaseError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignUp = async () => {
    if (!supabase || !email.trim() || password.length < 6) {
      setAuthErr('Indica email e password com pelo menos 6 caracteres.');
      return;
    }
    setAuthLoading(true);
    setAuthMsg(null);
    setAuthErr(null);
    try {
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) throw error;
      setAuthMsg(
        'Conta criada! Se a confirmação de email estiver ativa no Supabase, confirma o link no email e depois inicia sessão.',
      );
    } catch (err: unknown) {
      setAuthErr(formatSupabaseError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setAuthMsg('Sessão terminada. A app continua a funcionar localmente.');
  };

  const handlePullCloud = async () => {
    try {
      const res = await pullFromCloudNow();
      if (res.found) {
        flashSyncMsg('Dados da nuvem carregados com sucesso para este dispositivo!');
      } else {
        flashSyncMsg('A nuvem ainda não tem dados para esta conta.');
      }
    } catch {
      // Exact error is already captured in syncError & shown in diagnostics
    }
  };

  const handlePushLocal = async () => {
    setConfirmPushOpen(false);
    try {
      await pushToCloudNow();
      flashSyncMsg('Dados locais enviados para a nuvem com sucesso!');
    } catch {
      // Exact error is already captured in syncError & shown in diagnostics
    }
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseImportedJson(text);
      importFullData(imported);
      setBackupMsg('Backup JSON importado com sucesso!');
    } catch (err: unknown) {
      setBackupMsg(err instanceof Error ? err.message : 'Erro ao importar JSON.');
    } finally {
      e.target.value = '';
      window.setTimeout(() => setBackupMsg(null), 3500);
    }
  };

  const statusBadge = (() => {
    if (syncStatus === 'error') {
      return {
        label: 'Erro de Sync',
        cls: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
      };
    }
    if (syncStatus === 'syncing') {
      return {
        label: 'A sincronizar...',
        cls: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
      };
    }
    if (syncStatus === 'synced' && user) {
      return {
        label: 'Sincronizado',
        cls: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
      };
    }
    return {
      label: 'Offline / Local',
      cls: 'border-zinc-700 bg-zinc-950 text-zinc-400',
    };
  })();

  const activeError = syncError || authErr;

  return (
    <div className="space-y-4">
      {/* Cloud Sync Card (Supabase — Conta Pessoal) */}
      <section className="space-y-3.5 rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {isCloudAvailable ? (
              <Cloud className="h-4 w-4 text-emerald-400" />
            ) : (
              <HardDrive className="h-4 w-4 text-zinc-400" />
            )}
            <h3 className="text-sm font-bold text-white">Sincronização PC ↔ Telemóvel</h3>
          </div>
          <span
            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${statusBadge.cls}`}
          >
            {statusBadge.label}
          </span>
        </div>

        {!isCloudAvailable ? (
          <div className="rounded-xl border border-zinc-800 bg-zinc-950/75 p-3.5 text-xs text-zinc-400">
            <p className="font-semibold text-zinc-200">
              A funcionar localmente via localStorage (sem chaves Supabase neste build).
            </p>
            <p className="mt-1">
              Configura{' '}
              <code className="rounded bg-zinc-900 px-1.5 py-0.5 text-emerald-300">
                VITE_SUPABASE_URL
              </code>{' '}
              e{' '}
              <code className="rounded bg-zinc-900 px-1.5 py-0.5 text-emerald-300">
                VITE_SUPABASE_ANON_KEY
              </code>{' '}
              na Vercel (ou em <code className="rounded bg-zinc-900 px-1.5 py-0.5">.env.local</code>)
              e faz Redeploy.
            </p>
          </div>
        ) : user ? (
          <div className="space-y-3">
            {/* Conta autenticada + botão Sincronizar Agora */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                  Sessão permanente ativa
                </div>
                <div className="truncate text-sm font-bold text-white">{user.email}</div>
                <div className="mt-0.5 text-[11px] text-zinc-300">
                  {lastSyncedAt
                    ? `Última sincronização: ${new Date(lastSyncedAt).toLocaleTimeString('pt-PT')}`
                    : 'A aguardar primeira sincronização...'}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={syncStatus === 'syncing'}
                  onClick={() => void syncNow()}
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                  />
                  Sincronizar Agora
                </button>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="flex items-center gap-1 rounded-xl bg-zinc-800 px-3 py-2 text-xs font-semibold text-zinc-300 hover:bg-zinc-700"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sair
                </button>
              </div>
            </div>

            {manualSyncMsg && (
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200">
                {manualSyncMsg}
              </div>
            )}

            {/* Controlo manual 1-clique: Puxar vs Enviar */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={syncStatus === 'syncing'}
                onClick={() => void handlePullCloud()}
                className="flex items-center justify-center gap-2 rounded-xl border border-sky-500/35 bg-sky-500/10 px-3 py-2.5 text-xs font-bold text-sky-200 transition hover:bg-sky-500/20 disabled:opacity-50"
              >
                <CloudDownload className="h-4 w-4" />
                Puxar dados da nuvem
              </button>

              <button
                type="button"
                disabled={syncStatus === 'syncing'}
                onClick={() => setConfirmPushOpen(true)}
                className="flex items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-xs font-bold text-zinc-200 transition hover:bg-zinc-800 disabled:opacity-50"
              >
                <CloudUpload className="h-4 w-4 text-emerald-400" />
                Enviar dados locais para a nuvem
              </button>
            </div>

            <p className="text-[11px] text-zinc-500">
              Sync Pull-First ativo: ao abrir a app ou voltar ao separador, puxa automaticamente
              registos mais recentes do outro dispositivo e grava alterações locais em ~0,8 s.
            </p>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSignIn(e)} className="space-y-3">
            <p className="text-xs text-zinc-400">
              Inicia sessão uma única vez no PC e no telemóvel com a tua conta pessoal (sessão
              permanente).
            </p>

            <div className="space-y-2">
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="teu.email@exemplo.pt"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
              <input
                type="password"
                required
                autoComplete="current-password"
                placeholder="Password (mín. 6 caracteres)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {authMsg && <p className="text-xs font-medium text-emerald-300">{authMsg}</p>}

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={authLoading}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                <Lock className="h-3.5 w-3.5" />
                {authLoading ? 'A entrar...' : 'Iniciar Sessão'}
              </button>
              <button
                type="button"
                disabled={authLoading}
                onClick={() => void handleSignUp()}
                className="rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
              >
                Criar Conta
              </button>
            </div>
          </form>
        )}

        {/* Mini-bloco de Diagnóstico */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-950/90 p-3 text-xs">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            <ShieldCheck className="h-3.5 w-3.5 text-sky-400" />
            Diagnóstico de Sincronização
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">VITE_SUPABASE_URL</span>
              {supabaseDiagnostics.hasUrl ? (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Presente ({supabaseDiagnostics.urlHost})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-semibold text-rose-400">
                  <XCircle className="h-3.5 w-3.5" />
                  Em falta neste build
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">VITE_SUPABASE_ANON_KEY</span>
              {supabaseDiagnostics.hasAnonKey ? (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Presente neste build
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-semibold text-rose-400">
                  <XCircle className="h-3.5 w-3.5" />
                  Em falta neste build
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Sessão Supabase</span>
              {user ? (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Ativa ({initialPullDone ? 'Pull inicial OK' : 'A aguardar Pull'})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-semibold text-zinc-400">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                  Sem sessão ativa
                </span>
              )}
            </div>

            <div className="border-t border-zinc-800/80 pt-2">
              <div className="text-[11px] text-zinc-500">Estado / Último erro Supabase:</div>
              {activeError ? (
                <div className="mt-1 rounded-lg border border-rose-500/35 bg-rose-500/10 p-2 font-mono text-[11px] break-words text-rose-300">
                  {activeError}
                </div>
              ) : (
                <div className="mt-0.5 text-[11px] font-medium text-emerald-400">
                  Sem erros registados.
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Backup JSON + Demo Data + Reset */}
      <section className="space-y-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-4">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-sky-400" />
          <h3 className="text-sm font-bold text-white">Backup JSON & Dados de Teste</h3>
        </div>

        {backupMsg && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200">
            {backupMsg}
          </div>
        )}

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              exportAppDataToJsonFile(data);
              setBackupMsg('Backup JSON exportado!');
              window.setTimeout(() => setBackupMsg(null), 2500);
            }}
            className="flex items-center justify-center gap-2 rounded-xl bg-zinc-800 py-3 text-xs font-bold text-zinc-100 hover:bg-zinc-700"
          >
            <Download className="h-4 w-4 text-emerald-400" />
            Exportar Backup JSON
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-2 rounded-xl bg-zinc-800 py-3 text-xs font-bold text-zinc-100 hover:bg-zinc-700"
          >
            <Upload className="h-4 w-4 text-sky-400" />
            Importar Backup JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleFileImport(e)}
            className="hidden"
          />
        </div>

        <div className="grid grid-cols-1 gap-2 border-t border-zinc-800 pt-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              loadDemoDataset();
              setBackupMsg('Carregados 14 dias de demonstração! Espreita os gráficos em Progresso.');
              window.setTimeout(() => setBackupMsg(null), 4000);
            }}
            className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 py-3 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25"
          >
            Carregar dados de demonstração (14 dias)
          </button>

          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="flex items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 py-3 text-xs font-bold text-rose-300 hover:bg-rose-500/20"
          >
            <Trash2 className="h-4 w-4" />
            Limpar dados
          </button>
        </div>
      </section>

      {/* Modal confirmar envio manual local -> nuvem */}
      <Modal
        open={confirmPushOpen}
        onClose={() => setConfirmPushOpen(false)}
        title="Enviar dados locais para a nuvem?"
        subtitle="Substitui os dados guardados no Supabase pelos dados atuais deste dispositivo."
      >
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => setConfirmPushOpen(false)}
            className="flex-1 rounded-xl bg-zinc-800 py-3 text-xs font-bold text-zinc-200 hover:bg-zinc-700"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => void handlePushLocal()}
            className="flex-1 rounded-xl bg-emerald-500 py-3 text-xs font-bold text-zinc-950 hover:bg-emerald-400"
          >
            Confirmar Envio
          </button>
        </div>
      </Modal>

      <Modal
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        title="Limpar todos os dados?"
        subtitle="Repõe o perfil, metas e biblioteca de origem e apaga os registos diários e treinos."
      >
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => setConfirmClearOpen(false)}
            className="flex-1 rounded-xl bg-zinc-800 py-3 text-xs font-bold text-zinc-200 hover:bg-zinc-700"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => {
              clearAllData();
              setConfirmClearOpen(false);
              setBackupMsg('Todos os dados foram limpos e repostos para os valores base.');
              window.setTimeout(() => setBackupMsg(null), 3000);
            }}
            className="flex-1 rounded-xl bg-rose-500 py-3 text-xs font-bold text-white hover:bg-rose-400"
          >
            Confirmar Limpeza
          </button>
        </div>
      </Modal>
    </div>
  );
}
