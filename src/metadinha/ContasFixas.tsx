import { useRef, useState, type FormEvent } from 'react';
import { normalizar } from '@/domain/fatura';
import { brl, contasTot, diaDe, diaOk, novoId, parseValor, SUGESTOES, type Conta } from './dados';
import { useQuem } from './quem';

interface Props {
  contas: Conta[];
  aoMudar: (fn: (contas: Conta[]) => Conta[]) => void;
}

const fmtValor = (v: number) => (Number(v) || 0).toFixed(2).replace('.', ',');

export function ContasFixas({ contas, aoMudar }: Props) {
  const { nomeLeitor, podeEditar } = useQuem();
  const [nome, setNome] = useState('');
  const [valor, setValor] = useState('');
  const [dia, setDia] = useState('');
  const [dividir, setDividir] = useState(true);
  const nomeRef = useRef<HTMLInputElement>(null);
  const valorRef = useRef<HTMLInputElement>(null);

  const alterar = (i: number, mudanca: Partial<Conta>) =>
    aoMudar((cs) => cs.map((c, j) => (j === i ? { ...c, ...mudanca } : c)));

  function adicionar(e: FormEvent) {
    e.preventDefault();
    const n = nome.trim();
    const v = parseValor(valor);
    if (!n) {
      nomeRef.current?.focus();
      return;
    }
    if (!Number.isFinite(v)) {
      valorRef.current?.focus();
      return;
    }
    aoMudar((cs) => [
      ...cs,
      {
        id: novoId(),
        nome: n.slice(0, 60),
        valor: v,
        dividir,
        dia: diaOk(dia) ?? diaDe({ nome: n }),
      },
    ]);
    setNome('');
    setValor('');
    setDia('');
    setDividir(true);
    nomeRef.current?.focus();
  }

  const existentes = new Set(contas.map((c) => normalizar(c.nome)));
  const ct = contasTot(contas);

  return (
    <section className="band contas">
      <div className="wrap">
        <h2>Contas fixas do mês</h2>
        <p className="sub">
          Contas que não passam pelo cartão, como aluguel, luz e internet. Elas ficam salvas: no mês
          seguinte é só ajustar o valor do que mudou.
        </p>
        <div>
          {contas.length ? (
            contas.map((c, i) =>
              !podeEditar ? (
                <div className="crow ler" key={c.id || i}>
                  <b>{c.nome}</b>
                  <span>{brl(c.valor)}</span>
                  <span className="vd">
                    {diaDe(c) === null ? 'sem dia' : `vence dia ${diaDe(c)}`}
                  </span>
                  <span className="sp">{c.dividir ? 'dividida' : 'não dividida'}</span>
                </div>
              ) : (
                <div className="crow" key={c.id || i}>
                  <b>{c.nome}</b>
                  <input
                    className="txt num"
                    inputMode="decimal"
                    // key muda com o valor salvo: o campo volta ao valor formatado depois de editar
                    key={`v${c.valor}`}
                    defaultValue={fmtValor(c.valor)}
                    aria-label={`Valor de ${c.nome}`}
                    onBlur={(e) => {
                      const n = parseValor(e.target.value);
                      if (Number.isFinite(n)) alterar(i, { valor: n });
                      else e.target.value = fmtValor(c.valor);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.currentTarget.blur();
                    }}
                  />
                  <label className="vd">
                    vence dia{' '}
                    <input
                      className="txt num dia"
                      inputMode="numeric"
                      key={`d${diaDe(c) ?? ''}`}
                      defaultValue={diaDe(c) ?? ''}
                      aria-label={`Dia de vencimento de ${c.nome}`}
                      onBlur={(e) => alterar(i, { dia: diaOk(e.target.value) })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') e.currentTarget.blur();
                      }}
                    />
                  </label>
                  <label className="sp">
                    <input
                      type="checkbox"
                      checked={c.dividir}
                      onChange={(e) => alterar(i, { dividir: e.target.checked })}
                    />{' '}
                    dividir
                  </label>
                  <button
                    className="x"
                    type="button"
                    onClick={() => aoMudar((cs) => cs.filter((_, j) => j !== i))}
                  >
                    Remover
                  </button>
                </div>
              ),
            )
          ) : (
            <div className="empty">
              {podeEditar
                ? 'Nenhuma conta fixa ainda. Adicione abaixo.'
                : 'Nenhuma conta fixa neste mês.'}
            </div>
          )}
        </div>
        {podeEditar && (
          <>
            <form className="add" onSubmit={adicionar}>
              <input
                ref={nomeRef}
                className="txt"
                placeholder="Nome da conta"
                aria-label="Nome da conta"
                autoComplete="off"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
              />
              <input
                ref={valorRef}
                className="txt num"
                inputMode="decimal"
                placeholder="R$ 0,00"
                aria-label="Valor em reais"
                autoComplete="off"
                value={valor}
                onChange={(e) => setValor(e.target.value)}
              />
              <input
                className="txt num dia"
                inputMode="numeric"
                placeholder="dia"
                aria-label="Dia de vencimento"
                autoComplete="off"
                value={dia}
                onChange={(e) => setDia(e.target.value)}
              />
              <label className="sp">
                <input
                  type="checkbox"
                  checked={dividir}
                  onChange={(e) => setDividir(e.target.checked)}
                />{' '}
                dividir
              </label>
              <button className="btn" type="submit">
                Adicionar
              </button>
            </form>
            <div className="chips">
              {SUGESTOES.filter((n) => !existentes.has(normalizar(n))).map((n) => (
                <button
                  key={n}
                  className="chip"
                  type="button"
                  onClick={() => {
                    setNome(n);
                    setDia(String(diaDe({ nome: n }) ?? ''));
                    valorRef.current?.focus();
                  }}
                >
                  + {n}
                </button>
              ))}
            </div>
          </>
        )}
        <div className="ctot">
          {contas.length > 0 && (
            <>
              <div>
                <div className="lbl">Total das contas</div>
                <div className="mid">{brl(ct.tot)}</div>
              </div>
              <div>
                <div className="lbl">Parte do {nomeLeitor} nas contas</div>
                <div className="mid" style={{ color: 'var(--pink)' }}>
                  {brl(ct.half)}
                </div>
              </div>
            </>
          )}
        </div>
        {podeEditar && <div className="note">Salvo na sua conta.</div>}
      </div>
    </section>
  );
}
