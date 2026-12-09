import { CATEGORIAS, type CategoriaId } from '@/domain/fatura';
import { brl, chave, NOME_LEITOR, type SplitValor, type TxAnalisada } from './dados';

interface Props {
  tx: TxAnalisada[];
  aoDividir: (chave: string, valor: SplitValor) => void;
  aoCategoria: (chave: string, cat: CategoriaId) => void;
}

export function Categorias({ tx, aoDividir, aoCategoria }: Props) {
  const sums: Record<string, number> = {};
  for (const t of tx) sums[t.cat] = (sums[t.cat] ?? 0) + t.value;
  const ordem = CATEGORIAS.filter((c) => Math.abs(sums[c.id] ?? 0) > 0.004).toSorted(
    (a, b) => (sums[b.id] ?? 0) - (sums[a.id] ?? 0),
  );

  return (
    <section className="band list">
      <div className="wrap">
        <h2>Compras por categoria</h2>
        <p className="sub">
          Se alguma compra estiver na categoria errada, é só trocar. Marque “dividir” nas que vocês
          racham meio a meio, ou “só {NOME_LEITOR}” nas que são só dele. A ferramenta guarda a
          escolha e usa nas próximas faturas.
        </p>
        <div>
          {ordem.map((c) => {
            const itens = tx.map((t, i) => [t, i] as const).filter(([t]) => t.cat === c.id);
            return (
              // key estável: o <details> continua aberto quando os valores mudam
              <details className="cat" key={c.id}>
                <summary>
                  <span className="dot" style={{ background: c.cor }} />
                  <b>{c.nome}</b>
                  <span className="n">
                    {itens.length} {itens.length === 1 ? 'lançamento' : 'lançamentos'}
                  </span>
                  <span className="v">{brl(sums[c.id] ?? 0)}</span>
                </summary>
                <table>
                  <tbody>
                    {itens.map(([t, i]) => (
                      <tr key={i}>
                        <td className="d">{t.date}</td>
                        <td className="t">
                          {t.desc}
                          {t.parcela && <span className="p">parcela {t.parcela}</span>}
                        </td>
                        <td className={`m${t.value < 0 ? ' neg' : ''}`}>{brl(t.value)}</td>
                        <td className="s">
                          <label className="sp">
                            <input
                              type="checkbox"
                              checked={t.split === 0.5}
                              onChange={(e) => aoDividir(chave(t.desc), e.target.checked)}
                            />{' '}
                            dividir
                          </label>
                          <label className="sp">
                            <input
                              type="checkbox"
                              checked={t.split === 1}
                              onChange={(e) =>
                                aoDividir(chave(t.desc), e.target.checked ? 'felipe' : false)
                              }
                            />{' '}
                            só {NOME_LEITOR}
                          </label>
                        </td>
                        <td className="c">
                          <select
                            aria-label={`Categoria de ${t.desc}`}
                            value={t.cat}
                            onChange={(e) =>
                              aoCategoria(chave(t.desc), e.target.value as CategoriaId)
                            }
                          >
                            {CATEGORIAS.map((o) => (
                              <option key={o.id} value={o.id}>
                                {o.nome}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            );
          })}
        </div>
      </div>
    </section>
  );
}
