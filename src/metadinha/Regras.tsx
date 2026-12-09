import { CATEGORIAS } from '@/domain/fatura';
import { type Estado } from './dados';
import { useQuem } from './quem';

interface Props {
  learned: Estado['learned'];
  temSplit: boolean;
  aoEsquecer: () => void;
}

export function Regras({ learned, temSplit, aoEsquecer }: Props) {
  const { nomeLeitor, podeEditar } = useQuem();
  const ks = Object.keys(learned);

  return (
    <section className="band">
      <div className="wrap rules">
        <h2 style={{ color: 'var(--ink)' }}>Como as compras são separadas</h2>
        <ul>
          <li>
            <b>Mercado:</b> Carrefour (inclusive pelo iFood), supermercados, atacadões, hortifruti.
          </li>
          <li>
            <b>Delivery e restaurantes:</b> iFood, 99Food, Zé Delivery, pizzaria, lanchonete,
            padaria pelo app, bar.
          </li>
          <li>
            <b>Transporte:</b> Uber, 99, posto, pedágio.
          </li>
          <li>
            <b>Assinaturas:</b> Netflix, Spotify, Apple, HBO, Crunchyroll, iFood Club, Claude,
            celular.
          </li>
          <li>
            <b>Anúncios:</b> cobranças do Facebook/Instagram (FACEBK).
          </li>
          <li>
            <b>Dividido com o {nomeLeitor} (meio a meio):</b> mercado, delivery e restaurantes,
            Netflix e HBO, e as contas fixas marcadas. Qualquer outra compra pode ser marcada como
            “dividir”, ou como “só {nomeLeitor}” para entrar inteira na parte dele.
          </li>
          <li>
            <b>Compras parceladas:</b> toda compra parcelada, de qualquer loja (só a parcela deste
            mês).
          </li>
          <li>
            <b>Compras:</b> Magalu, Shopee, Mercado Livre, KaBuM, Casas Bahia e lojas de roupa.
          </li>
          <li>
            <b>Cabelo e unhas:</b> cabeleireiro, salão, manicure.
          </li>
          <li>
            <b>Juros e encargos:</b> parcelamento da fatura, IOF, juros, anuidade.
          </li>
        </ul>
        Pagamentos da fatura e parcelas das próximas faturas ficam de fora. O parcelamento da
        própria fatura continua em Juros e encargos.
        {(ks.length > 0 || temSplit) && (
          <div>
            <p style={{ marginTop: 20 }}>
              Escolhas que você já ensinou:{' '}
              {ks.map((k, i) => (
                <span key={k}>
                  {i > 0 && ' · '}
                  <b>{k}</b> → {CATEGORIAS.find((c) => c.id === learned[k])?.nome ?? ''}
                </span>
              ))}
            </p>
            {podeEditar && (
              <button className="btn ghost" type="button" onClick={aoEsquecer}>
                Esquecer essas escolhas
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
