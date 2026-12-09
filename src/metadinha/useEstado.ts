import { useCallback, useEffect, useRef, useState } from 'react';
import { getSupabase } from '@/lib/supabase';
import { mesDe, novoId, type Estado, type Mes } from './dados';
import { carregarDaNuvem, enviarDiferencas, mensagemDe, type Contexto } from './nuvem';

export type MudarEstado = (fn: (e: Estado) => Estado) => void;
export type AlterarMes = (ym: string, fn: (m: Mes) => Mes) => void;

/**
 * Estado do app inteiro, guardado no Supabase.
 *
 * As telas mudam o estado na hora (fica rápido). Logo depois, um efeito compara
 * o estado novo com o último enviado e grava a diferença no banco. As gravações
 * entram numa fila e vão uma de cada vez, na ordem em que aconteceram.
 * Se uma falhar, mostramos o erro e lemos tudo do banco de novo, para a tela
 * nunca mostrar algo que não foi salvo.
 */
export function useEstado(casaId: string) {
  const [estado, setEstadoBruto] = useState<Estado | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [versao, setVersao] = useState(0);
  const [salvando, setSalvando] = useState(0);

  const enviado = useRef<Estado | null>(null);
  const contexto = useRef<Contexto | null>(null);
  const fila = useRef<Promise<void>>(Promise.resolve());
  // muda quando recarregamos: gravações antigas ainda na fila são descartadas
  const geracao = useRef(0);

  // 1. Carrega tudo da casa (e de novo quando `versao` muda)
  useEffect(() => {
    let cancelado = false;
    carregarDaNuvem(getSupabase(), casaId)
      .then(({ estado: novo, contexto: ctx }) => {
        if (cancelado) return;
        contexto.current = ctx;
        enviado.current = novo; // já está no banco: nada a enviar
        setEstadoBruto(novo);
      })
      .catch((e: unknown) => {
        if (!cancelado) setErro(`Não consegui carregar os dados: ${mensagemDe(e)}`);
      });
    return () => {
      cancelado = true;
    };
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- versao é o gatilho de "recarregar"
  }, [casaId, versao]);

  // 2. A cada mudança, põe a diferença na fila de gravação
  useEffect(() => {
    const antes = enviado.current;
    const ctx = contexto.current;
    if (!estado || !antes || !ctx || estado === antes) return;
    enviado.current = estado;
    const minhaGeracao = geracao.current;
    setSalvando((n) => n + 1);
    fila.current = fila.current
      .then(async () => {
        if (minhaGeracao !== geracao.current) return;
        await enviarDiferencas(getSupabase(), ctx, antes, estado);
      })
      .catch((e: unknown) => {
        geracao.current++;
        setErro(`Não consegui salvar (${mensagemDe(e)}). Recarreguei os dados da sua conta.`);
        setVersao((v) => v + 1);
      })
      .finally(() => setSalvando((n) => n - 1));
  }, [estado]);

  // 3. Avisa antes de fechar a aba se ainda há algo indo para o banco
  useEffect(() => {
    if (!salvando) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', avisar);
    return () => removeEventListener('beforeunload', avisar);
  }, [salvando]);

  const setEstado = useCallback<MudarEstado>((fn) => {
    setEstadoBruto((e) => (e ? fn(e) : e));
  }, []);

  /** Altera um mês. Qualquer alteração marca o mês como salvo (entra no histórico). */
  const alterarMes = useCallback<AlterarMes>((ym, fn) => {
    setEstadoBruto((e) => {
      if (!e) return e;
      let base = e.meses[ym];
      if (!base) {
        // mês novo começa com cópias das contas do mês anterior; cada cópia é
        // uma linha nova no banco, então precisa de id próprio
        const inicial = mesDe(e.meses, ym);
        base = { ...inicial, contas: inicial.contas.map((c) => ({ ...c, id: novoId() })) };
      }
      return { ...e, meses: { ...e.meses, [ym]: { ...fn(base), saved: true } } };
    });
  }, []);

  return {
    estado,
    erro,
    salvando: salvando > 0,
    limparErro: () => setErro(null),
    tentarDeNovo: () => {
      setErro(null);
      setVersao((v) => v + 1);
    },
    setEstado,
    alterarMes,
  };
}
