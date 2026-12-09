import { useCallback, useEffect, useState } from 'react';
import type { Database } from '@/lib/database.types';
import { getSupabase } from '@/lib/supabase';

type Tabelas = Database['public']['Tables'];

export interface Pessoas {
  membros: Pick<Tabelas['membros']['Row'], 'user_id' | 'nome' | 'papel'>[];
  /** convites ainda não aceitos (a RLS só mostra para a dona) */
  convites: Pick<Tabelas['convites']['Row'], 'id' | 'email' | 'nome'>[];
}

/** Quem faz parte da casa e quem foi convidado. */
export function usePessoas() {
  const [pessoas, setPessoas] = useState<Pessoas>({ membros: [], convites: [] });
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    let cancelado = false;
    const sb = getSupabase();
    void Promise.all([
      sb.from('membros').select('user_id, nome, papel').order('criado_em'),
      sb.from('convites').select('id, email, nome').is('aceito_em', null).order('criado_em'),
    ]).then(([m, c]) => {
      // se falhar, os textos usam o nome padrão; não vale travar o app por isso
      if (!cancelado) setPessoas({ membros: m.data ?? [], convites: c.data ?? [] });
    });
    return () => {
      cancelado = true;
    };
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- versao é o gatilho de "recarregar"
  }, [versao]);

  const recarregar = useCallback(() => setVersao((v) => v + 1), []);
  return { pessoas, recarregar };
}
