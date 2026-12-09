import { useCallback, useEffect, useState } from 'react';
import { carregarEstado, mesDe, salvarEstado, type Estado, type Mes } from './dados';

/** Estado do app inteiro, salvo no localStorage a cada mudança. */
export function useEstado() {
  const [estado, setEstado] = useState<Estado>(carregarEstado);

  useEffect(() => {
    salvarEstado(estado);
  }, [estado]);

  /** Altera um mês. Qualquer alteração marca o mês como salvo (entra no histórico). */
  const alterarMes = useCallback((ym: string, fn: (m: Mes) => Mes) => {
    setEstado((e) => ({
      ...e,
      meses: { ...e.meses, [ym]: { ...fn(mesDe(e.meses, ym)), saved: true } },
    }));
  }, []);

  return { estado, setEstado, alterarMes };
}
