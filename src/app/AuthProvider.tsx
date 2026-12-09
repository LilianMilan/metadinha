import type { Session } from '@supabase/supabase-js';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getSupabase } from '@/lib/supabase';
import { AuthContext, type AuthContextValue, type AuthState, type Membro } from './auth-context';

/** Descobre a casa de quem logou. Se houver convite pendente, aceita antes. */
async function carregarMembro(userId: string): Promise<Membro | null> {
  const supabase = getSupabase();

  // aceitar_convite devolve a casa da pessoa: a que ela já tinha, ou a do
  // convite que acabou de aceitar. null = não é membro e não tinha convite.
  const { data: casaId, error: erroConvite } = await supabase.rpc('aceitar_convite');
  if (erroConvite) throw erroConvite;
  if (!casaId) return null;

  const { data, error } = await supabase
    .from('membros')
    .select('papel, nome, casa_id, casas ( nome )')
    .eq('user_id', userId)
    .single();
  if (error) throw error;

  return { casaId: data.casa_id, casaNome: data.casas.nome, papel: data.papel, nome: data.nome };
}

/** Resultado da busca da casa, marcado com o usuário a que se refere. */
type Resultado = { userId: string } & (
  { tipo: 'membro'; membro: Membro } | { tipo: 'sem-casa' } | { tipo: 'erro'; mensagem: string }
);

export function AuthProvider({ children }: { children: ReactNode }) {
  // undefined = ainda não sabemos; null = sem sessão
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [versao, setVersao] = useState(0);

  // 1. Acompanha a sessão. onAuthStateChange avisa no login, no logout, quando
  //    o token é renovado e quando a página abre a partir do link do e-mail.
  useEffect(() => {
    const supabase = getSupabase();
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_evento, novaSessao) => {
      // Não chamar o Supabase aqui dentro: a documentação avisa que isso pode
      // travar. Só guardamos a sessão; o efeito abaixo faz o resto.
      setSession(novaSessao);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // 2. Sempre que muda QUEM está logado (não a cada renovação do token), ou
  //    quando pedem recarregar, busca a casa e o papel.
  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) return;
    let cancelado = false;
    carregarMembro(userId)
      .then((membro) => {
        if (cancelado) return;
        setResultado(membro ? { userId, tipo: 'membro', membro } : { userId, tipo: 'sem-casa' });
      })
      .catch((e: unknown) => {
        if (cancelado) return;
        const mensagem = e instanceof Error ? e.message : 'Erro desconhecido';
        setResultado({ userId, tipo: 'erro', mensagem });
      });
    return () => {
      cancelado = true;
    };
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- versao é o gatilho de "recarregar"
  }, [userId, versao]);

  // 3. O estado final é DERIVADO durante o render, não guardado à parte:
  //    assim nunca fica dessincronizado da sessão.
  const state = useMemo<AuthState>(() => {
    if (session === undefined) return { status: 'carregando' };
    if (session === null) return { status: 'deslogado' };
    if (resultado?.userId !== session.user.id) return { status: 'carregando' };
    const email = session.user.email ?? '';
    switch (resultado.tipo) {
      case 'membro':
        return { status: 'pronto', email, membro: resultado.membro };
      case 'sem-casa':
        return { status: 'sem-casa', email };
      case 'erro':
        return { status: 'erro', email, mensagem: resultado.mensagem };
    }
  }, [session, resultado]);

  const recarregar = useCallback(() => setVersao((v) => v + 1), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      state,
      recarregar,
      sair: async () => {
        await getSupabase().auth.signOut();
      },
    }),
    [state, recarregar],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
