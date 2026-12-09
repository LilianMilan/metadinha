import { createContext, useContext } from 'react';
import type { Database } from '@/lib/database.types';

export type Papel = Database['public']['Enums']['papel'];

export interface Membro {
  casaId: string;
  casaNome: string;
  papel: Papel;
  nome: string;
}

/**
 * Em que pé está a pessoa:
 *   carregando → ainda descobrindo se há sessão
 *   deslogado  → mostra o login
 *   sem-casa   → logou, mas não é membro de nenhuma casa (nem tinha convite)
 *   pronto     → logou e sabemos a casa e o papel
 *   erro       → falhou ao buscar os dados da casa
 */
export type AuthState =
  | { status: 'carregando' }
  | { status: 'deslogado' }
  | { status: 'sem-casa'; email: string }
  | { status: 'pronto'; email: string; membro: Membro }
  | { status: 'erro'; email: string; mensagem: string };

export interface AuthContextValue {
  state: AuthState;
  /** Busca de novo a casa e o papel (ex.: depois de criar a casa). */
  recarregar: () => void;
  sair: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>');
  return ctx;
}

/** Atalho para telas que só existem com a casa carregada. */
export function useMembro(): Membro {
  const { state } = useAuth();
  if (state.status !== 'pronto') throw new Error('useMembro usado fora de uma rota com casa');
  return state.membro;
}

/** true quando quem está vendo pode editar (a dona). */
export function usePodeEditar(): boolean {
  return useMembro().papel === 'dona';
}
