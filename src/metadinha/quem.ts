import { createContext, useContext } from 'react';

/** Quem está usando o app e quem são as duas pessoas da casa. */
export interface Quem {
  /** nome de quem só visualiza (ou do convite, se ainda não entrou) */
  nomeLeitor: string;
  /** nome de quem edita */
  nomeDona: string;
  /** true para a dona; o leitor só visualiza */
  podeEditar: boolean;
}

export const QuemContext = createContext<Quem>({
  nomeLeitor: 'Parceiro',
  nomeDona: '',
  podeEditar: true,
});

export const useQuem = () => useContext(QuemContext);
