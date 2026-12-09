import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { Icone } from '@/components/Icone';
import { useMembro } from './auth-context';
import { SECOES } from './secoes';

/**
 * Celular: barra fixa embaixo com as seções principais + "Mais".
 * Computador (≥ 900px): menu lateral com todas as seções.
 * O CSS decide qual dos dois aparece.
 */
export function Layout() {
  const membro = useMembro();
  const { pathname } = useLocation();
  const secundarias = SECOES.filter((s) => !s.principal);
  const emMais = pathname === '/mais' || secundarias.some((s) => pathname.startsWith(s.to));

  return (
    <div className="shell">
      <aside className="lateral">
        <Marca casa={membro.casaNome} />
        <nav className="lateral__nav" aria-label="Seções">
          {SECOES.map((s) => (
            <NavLink key={s.to} to={s.to} end={s.to === '/'} className="lateral__item">
              <Icone nome={s.icone} />
              {s.rotulo}
            </NavLink>
          ))}
        </nav>
        {membro.papel === 'leitor' && <span className="etiqueta">só visualização</span>}
      </aside>

      <div className="conteudo">
        <header className="topo">
          <Marca casa={membro.casaNome} />
          {membro.papel === 'leitor' && <span className="etiqueta">só visualização</span>}
        </header>
        <main className="pagina">
          <Outlet />
        </main>
      </div>

      <nav className="barra" aria-label="Seções">
        {SECOES.filter((s) => s.principal).map((s) => (
          <NavLink key={s.to} to={s.to} end={s.to === '/'} className="barra__item">
            <Icone nome={s.icone} />
            <span>{s.rotulo === 'Contas fixas' ? 'Contas' : s.rotulo}</span>
          </NavLink>
        ))}
        <Link to="/mais" className={`barra__item${emMais ? ' active' : ''}`}>
          <Icone nome="mais" />
          <span>Mais</span>
        </Link>
      </nav>
    </div>
  );
}

function Marca({ casa }: { casa: string }) {
  return (
    <div className="marca-topo">
      <strong>Metadinha</strong>
      <small className="muted">{casa}</small>
    </div>
  );
}

/** Tela "Mais" do celular: as seções que não cabem na barra de baixo. */
export function MaisPage() {
  return (
    <div className="pilha">
      <h2>Mais</h2>
      <nav className="card lista-links">
        {SECOES.filter((s) => !s.principal).map((s) => (
          <Link key={s.to} to={s.to} className="lista-links__item">
            <Icone nome={s.icone} />
            <span>{s.rotulo}</span>
            <span className="muted" aria-hidden="true">
              ›
            </span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
