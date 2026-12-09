import type { NomeIcone } from '@/components/Icone';

export interface Secao {
  to: string;
  rotulo: string;
  icone: NomeIcone;
  /** aparece direto na barra de baixo do celular (as outras ficam em "Mais") */
  principal: boolean;
}

export const SECOES: readonly Secao[] = [
  { to: '/', rotulo: 'Início', icone: 'inicio', principal: true },
  { to: '/fatura', rotulo: 'Fatura', icone: 'fatura', principal: true },
  { to: '/contas', rotulo: 'Contas fixas', icone: 'contas', principal: true },
  { to: '/pagamentos', rotulo: 'Pagamentos', icone: 'pagamentos', principal: true },
  { to: '/acertos', rotulo: 'Acertos', icone: 'acertos', principal: false },
  { to: '/historico', rotulo: 'Histórico', icone: 'historico', principal: false },
  { to: '/config', rotulo: 'Configurações', icone: 'config', principal: false },
];
