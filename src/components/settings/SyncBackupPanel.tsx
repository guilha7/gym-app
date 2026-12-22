import { useRef, useState } from 'react';
import {
  Cloud,
  Database,
  Download,
  HardDrive,
  LogOut,
  Mail,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { exportAppDataToJsonFile, parseImportedJson } from '../../lib/storage';
import { supabase } from '../../lib/supabase';
import { Modal } from '../ui/Modal';

export function SyncBackupPanel() {
  const {
    data,
    isCloudAvailable,
    user,
    syncStatus,
    syncError,
    lastSyncedAt,
    syncNow,
    loadDemoDataset,
    clearAllData,
    importFullData,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [authMode, setAuthMode] = useState<'password' | 'magic'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const [authErr, setAuthErr] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !email.trim()) return;
    setAuthLoading(true);
    setAuthMsg(null);
    setAuthErr(null);

    try {
      if (authMode === 'magic') {
        const { error } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        setAuthMsg('Magic Link enviado! Verifica o teu email para entrar.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          // If user doesn't exist yet, guide clearly or allow sign up
          setAuthErr(error.message);
        } else {
          setAuthMsg('Sessão iniciada com sucesso!');
        }
      }
    } catch (err: unknown) {
      setAuthErr(err instanceof Error ? err.message : 'Erro de autenticação.');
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
      setAuthMsg('Conta criada! Se tiveres confirmação de email ativa, verifica a caixa de entrada.');
    } catch (err: unknown) {
      setAuthErr(err instanceof Error ? err.message : 'Erro ao criar conta.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setAuthMsg('Sessão terminada. A app continua a funcionar localmente.');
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

  return (
    <div className="space-y-4">
      {/* Cloud Sync Card (Supabase) */}
      <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {isCloudAvailable ? (
              <Cloud className="h-4 w-4 text-emerald-400" />
            ) : (
              <HardDrive className="h-4 w-4 text-zinc-400" />
            )}
            <h3 className="text-sm font-bold text-white">Sincronização (Telemóvel + PC)</h3>
          </div>
          <span className="rounded-full bg-zinc-950 px-2.5 py-1 text-[11px] font-semibold text-zinc-400">
            {isCloudAvailable ? (user ? 'Supabase Ativo' : 'Supabase Pronto') : 'Modo Local'}
          </span>
        </div>

        {!isCloudAvailable ? (
          <div className="rounded-xl border border-zinc-800 bg-zinc-950/75 p-3.5 text-xs text-zinc-400">
            <p className="font-semibold text-zinc-200">
              A funcionar 100% localmente via localStorage.
            </p>
            <p className="mt-1">
              Para sincronizar automaticamente entre telemóvel e PC, configura{' '}
              <code className="rounded bg-zinc-900 px-1.5 py-0.5 text-emerald-300">
                VITE_SUPABASE_URL
              </code>{' '}
              e{' '}
              <code className="rounded bg-zinc-900 px-1.5 py-0.5 text-emerald-300">
                VITE_SUPABASE_ANON_KEY
              </code>{' '}
              e corre o ficheiro{' '}
              <code className="rounded bg-zinc-900 px-1.5 py-0.5 text-sky-300">
                supabase/schema.sql
              </code>{' '}
              no teu projeto Supabase.
            </p>
          </div>
        ) : user ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
              <div>
                <div className="text-xs font-bold text-emerald-200">{user.email}</div>
                <div className="text-[11px] text-zinc-400">
                  Estado:{' '}
                  {syncStatus === 'syncing'
                    ? 'A sincronizar...'
                    : syncStatus === 'error'
                      ? `Erro: ${syncError}`
                      : lastSyncedAt
                        ? `Sincronizado às ${new Date(lastSyncedAt).toLocaleTimeString('pt-PT')}`
                        : 'Ligado'}
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void syncNow()}
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-zinc-950 hover:bg-emerald-400"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                  Sincronizar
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
          </div>
        ) : (
          <form onSubmit={(e) => void handleAuthSubmit(e)} className="space-y-3">
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-zinc-950 p-1">
              <button
                type="button"
                onClick={() => setAuthMode('password')}
                className={`rounded-lg py-1.5 text-xs font-semibold ${
                  authMode === 'password' ? 'bg-zinc-800 text-white' : 'text-zinc-500'
                }`}
              >
                Email + Password
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('magic')}
                className={`rounded-lg py-1.5 text-xs font-semibold ${
                  authMode === 'magic' ? 'bg-zinc-800 text-white' : 'text-zinc-500'
                }`}
              >
                Magic Link
              </button>
            </div>

            <input
              type="email"
              required
              placeholder="teu.email@exemplo.pt"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
            {authMode === 'password' && (
              <input
                type="password"
                required
                placeholder="Password (mín. 6 caracteres)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            )}

            {authErr && <p className="text-xs text-rose-400">{authErr}</p>}
            {authMsg && <p className="text-xs text-emerald-300">{authMsg}</p>}

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={authLoading}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                <Mail className="h-3.5 w-3.5" />
                {authMode === 'magic' ? 'Enviar Magic Link' : 'Entrar'}
              </button>
              {authMode === 'password' && (
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => void handleSignUp()}
                  className="rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
                >
                  Criar Conta
                </button>
              )}
            </div>
          </form>
        )}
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
