import { useMembro } from '@/app/auth-context';

export function InicioPage() {
  const membro = useMembro();
  return (
    <div className="pilha">
      <h2>Oi, {membro.nome}!</h2>
      <p className="card muted">
        O resumo do mês (quanto cada um paga nos dias 15 e 30, próximos vencimentos e acertos
        pendentes) chega na Etapa 4.
      </p>
    </div>
  );
}
