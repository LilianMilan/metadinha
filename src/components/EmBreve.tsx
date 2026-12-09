export function EmBreve({ titulo, etapa }: { titulo: string; etapa: number }) {
  return (
    <div className="pilha">
      <h2>{titulo}</h2>
      <p className="card muted">Em breve (Etapa {etapa}).</p>
    </div>
  );
}
