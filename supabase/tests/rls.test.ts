/**
 * Testes das regras de acesso (RLS) do banco.
 *
 * Roda as migrations num Postgres em memória (PGlite), sem Docker e sem
 * internet, e confere o que cada personagem consegue fazer:
 *   dona     → cria a casa e escreve tudo
 *   leitor   → entra por convite e só lê
 *   estranho → logado, mas sem convite: não vê nada
 *   anon     → sem login: nem chega nas tabelas
 *
 * O Supabase tem coisas que o Postgres puro não tem (schema auth, auth.uid(),
 * papéis anon/authenticated). O bloco "stub" recria o mínimo delas, do jeito
 * que o Supabase faz: auth.uid() lê o id do usuário do JWT da requisição.
 */
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

const MIGRATIONS = join(import.meta.dirname, '..', 'migrations');

const USERS = {
  dona: { id: '00000000-0000-0000-0000-00000000000a', email: 'dona@exemplo.com' },
  leitor: { id: '00000000-0000-0000-0000-00000000000b', email: 'leitor@exemplo.com' },
  estranho: { id: '00000000-0000-0000-0000-00000000000c', email: 'estranho@exemplo.com' },
  outra: { id: '00000000-0000-0000-0000-00000000000d', email: 'outra@exemplo.com' },
} as const;
type Quem = keyof typeof USERS | 'anon';

const db = new PGlite();

/** Executa uma consulta "como" uma das personagens, com o papel e o JWT dela. */
async function como<T = Record<string, unknown>>(quem: Quem, sql: string, params: unknown[] = []) {
  const sub = quem === 'anon' ? '' : USERS[quem].id;
  const role = quem === 'anon' ? 'anon' : 'authenticated';
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [sub]);
  await db.exec(`set role ${role}`);
  try {
    return await db.query<T>(sql, params);
  } finally {
    await db.exec('reset role');
  }
}

let casa: string;
let mes: string;

/** Dona cria um convite (papel como texto, para testar o check do banco). */
const convidar = (email: string, papel = 'leitor') =>
  como(
    'dona',
    `insert into public.convites (casa_id, email, nome, papel)
     values ($1, $2, 'Leitor', $3::public.papel)`,
    [casa, email, papel],
  );

beforeAll(async () => {
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    grant usage on schema public to anon, authenticated;
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
  `);
  for (const u of Object.values(USERS)) {
    await db.query('insert into auth.users values ($1, $2)', [u.id, u.email]);
  }
  for (const file of readdirSync(MIGRATIONS)
    .filter((f) => f.endsWith('.sql'))
    .toSorted()) {
    await db.exec(readFileSync(join(MIGRATIONS, file), 'utf8'));
  }
}, 60_000); // o PGlite leva alguns segundos para iniciar

describe('casa e convite', () => {
  it('dona cria a casa e vira dona', async () => {
    const r = await como<{ id: string }>(
      'dona',
      `select public.criar_casa('Nossa casa', 'Dona') as id`,
    );
    casa = r.rows[0]!.id;
    const m = await como<{ papel: string }>(
      'dona',
      'select papel from public.membros where user_id = auth.uid()',
    );
    expect(m.rows[0]?.papel).toBe('dona');
  });

  it('ninguém participa de duas casas', async () => {
    await expect(como('dona', `select public.criar_casa('Outra', 'Dona')`)).rejects.toThrow(
      'Você já participa de uma casa',
    );
  });

  it('sem login não chama criar_casa', async () => {
    await expect(como('anon', `select public.criar_casa('X', 'Y')`)).rejects.toThrow(
      'permission denied',
    );
  });

  it('dona convida; convite pendente duplicado e convite como dona são recusados', async () => {
    await convidar(USERS.leitor.email);
    await expect(convidar(USERS.leitor.email)).rejects.toThrow('convites_um_pendente_por_email');
    await expect(convidar('z@exemplo.com', 'dona')).rejects.toThrow('convites_papel_check');
  });

  it('quem não tem convite não entra', async () => {
    const r = await como<{ c: string | null }>('estranho', 'select public.aceitar_convite() as c');
    expect(r.rows[0]?.c).toBeNull();
  });

  it('leitor aceita o convite com o e-mail do login e entra como leitor', async () => {
    const r = await como<{ c: string }>('leitor', 'select public.aceitar_convite() as c');
    expect(r.rows[0]?.c).toBe(casa);
    const m = await como<{ papel: string; nome: string }>(
      'leitor',
      'select papel, nome from public.membros where user_id = auth.uid()',
    );
    expect(m.rows[0]).toEqual({ papel: 'leitor', nome: 'Leitor' });
  });

  it('aceitar de novo só devolve a casa', async () => {
    const r = await como<{ c: string }>('leitor', 'select public.aceitar_convite() as c');
    expect(r.rows[0]?.c).toBe(casa);
  });
});

describe('dados: membros leem, só a dona escreve', () => {
  it('dona insere mês, lançamento e acerto', async () => {
    const r = await como<{ id: string }>(
      'dona',
      `insert into public.meses (casa_id, ym) values ($1, '2026-12') returning id`,
      [casa],
    );
    mes = r.rows[0]!.id;
    await como(
      'dona',
      `insert into public.lancamentos (casa_id, mes_id, ordem, data, descricao, valor)
       values ($1, $2, 1, '07/11', 'DL *UberRides', 19.94)`,
      [casa, mes],
    );
    await como(
      'dona',
      `insert into public.acertos (casa_id, descricao, valor) values ($1, 'Adiantamento', 100)`,
      [casa],
    );
    const n = await como<{ n: number }>(
      'dona',
      `select ((select count(*) from public.lancamentos) + (select count(*) from public.acertos))::int as n`,
    );
    expect(n.rows[0]?.n).toBe(2);
  });

  it('leitor vê os lançamentos', async () => {
    const r = await como<{ n: number }>(
      'leitor',
      'select count(*)::int as n from public.lancamentos',
    );
    expect(r.rows[0]?.n).toBe(1);
  });

  it('leitor não insere', async () => {
    await expect(
      como('leitor', `insert into public.acertos (casa_id, descricao, valor) values ($1, 'x', 1)`, [
        casa,
      ]),
    ).rejects.toThrow('row-level security');
  });

  it('leitor não altera nem apaga (0 linhas afetadas)', async () => {
    const up = await como('leitor', 'update public.lancamentos set valor = 0');
    const del = await como('leitor', 'delete from public.acertos');
    expect(up.affectedRows).toBe(0);
    expect(del.affectedRows).toBe(0);
  });

  it('leitor não vê os convites', async () => {
    const r = await como<{ n: number }>('leitor', 'select count(*)::int as n from public.convites');
    expect(r.rows[0]?.n).toBe(0);
  });

  it('estranho logado não vê nada da casa', async () => {
    const r = await como<{ n: number }>(
      'estranho',
      `select ((select count(*) from public.casas) + (select count(*) from public.membros)
             + (select count(*) from public.lancamentos) + (select count(*) from public.acertos))::int as n`,
    );
    expect(r.rows[0]?.n).toBe(0);
  });

  it('estranho não escreve na casa alheia', async () => {
    await expect(
      como('estranho', `insert into public.meses (casa_id, ym) values ($1, '2027-01')`, [casa]),
    ).rejects.toThrow('row-level security');
  });

  it('sem login não lê nenhuma tabela', async () => {
    await expect(como('anon', 'select * from public.lancamentos')).rejects.toThrow(
      'permission denied',
    );
  });

  it('funções auxiliares do schema private não ficam expostas', async () => {
    await expect(como('anon', 'select private.eh_membro($1)', [casa])).rejects.toThrow(
      'permission denied',
    );
  });
});

describe('membros', () => {
  it('leitor não muda o próprio papel', async () => {
    const r = await como(
      'leitor',
      `update public.membros set papel = 'dona' where user_id = auth.uid()`,
    );
    expect(r.affectedRows).toBe(0);
  });

  it('nem a dona troca papéis, só o nome', async () => {
    await expect(
      como('dona', `update public.membros set papel = 'dona' where papel = 'leitor'`),
    ).rejects.toThrow('Só o nome do membro pode ser alterado');
    const r = await como('dona', `update public.membros set nome = 'Lê' where papel = 'leitor'`);
    expect(r.affectedRows).toBe(1);
  });

  it('dona não remove a si mesma', async () => {
    const r = await como('dona', `delete from public.membros where papel = 'dona'`);
    expect(r.affectedRows).toBe(0);
  });
});

describe('integridade entre casas', () => {
  it('não grava lançamento de uma casa num mês de outra', async () => {
    const r = await como<{ id: string }>(
      'outra',
      `select public.criar_casa('Outra casa', 'Outra') as id`,
    );
    const casa2 = r.rows[0]!.id;
    // a "outra" é dona da casa2 (passa na RLS), mas o mês é da primeira casa
    await expect(
      como(
        'outra',
        `insert into public.lancamentos (casa_id, mes_id, ordem, descricao, valor)
         values ($1, $2, 99, 'x', 1)`,
        [casa2, mes],
      ),
    ).rejects.toThrow('lancamentos_mes_id_casa_id_fkey');
    // e a dona da primeira casa não grava dizendo que é da casa2
    await expect(
      como(
        'dona',
        `insert into public.lancamentos (casa_id, mes_id, ordem, descricao, valor)
         values ($1, $2, 99, 'x', 1)`,
        [casa2, mes],
      ),
    ).rejects.toThrow('row-level security');
  });
});

describe('recebimentos e caixinha', () => {
  it('dona anota o que recebeu (contas e caixinha)', async () => {
    await como(
      'dona',
      `insert into public.recebimentos (casa_id, mes_id, valor, tipo)
       values ($1, $2, 800, 'contas'), ($1, $2, 200, 'caixinha')`,
      [casa, mes],
    );
    const r = await como<{ n: number }>(
      'dona',
      'select count(*)::int as n from public.recebimentos',
    );
    expect(r.rows[0]?.n).toBe(2);
  });

  it('leitor vê, mas não anota, não altera e não apaga', async () => {
    const r = await como<{ n: number }>(
      'leitor',
      'select count(*)::int as n from public.recebimentos',
    );
    expect(r.rows[0]?.n).toBe(2);
    await expect(
      como(
        'leitor',
        `insert into public.recebimentos (casa_id, mes_id, valor) values ($1, $2, 1)`,
        [casa, mes],
      ),
    ).rejects.toThrow('row-level security');
    const up = await como('leitor', 'update public.recebimentos set valor = 1');
    const del = await como('leitor', 'delete from public.recebimentos');
    expect(up.affectedRows).toBe(0);
    expect(del.affectedRows).toBe(0);
  });

  it('estranho não vê e sem login nem chega na tabela', async () => {
    const r = await como<{ n: number }>(
      'estranho',
      'select count(*)::int as n from public.recebimentos',
    );
    expect(r.rows[0]?.n).toBe(0);
    await expect(como('anon', 'select * from public.recebimentos')).rejects.toThrow(
      'permission denied',
    );
  });

  it('valor zero ou negativo é recusado', async () => {
    await expect(
      como('dona', `insert into public.recebimentos (casa_id, mes_id, valor) values ($1, $2, 0)`, [
        casa,
        mes,
      ]),
    ).rejects.toThrow('recebimentos_valor_check');
  });
});
