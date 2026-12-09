import type { ReactNode } from 'react';

/** Tela simples e estreita, com o nome do app no topo (login, carregando, erros). */
export function Tela({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <main className="band">
      <div className="wrap tela">
        <div className="marca">Metadinha</div>
        <h1>{titulo}</h1>
        {children}
      </div>
    </main>
  );
}
