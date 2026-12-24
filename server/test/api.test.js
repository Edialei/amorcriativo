import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import request from 'supertest';

// Os testes usam um banco próprio ("<nome>_test"), recriado a cada execução. O banco real nunca é tocado.
const urlOriginal = process.env.DATABASE_URL ?? (await import('../src/config.js')).config.databaseUrl;
if (!urlOriginal) throw new Error('Defina DATABASE_URL no .env para rodar os testes.');
const url = new URL(urlOriginal);
const nomeBanco = `${url.pathname.slice(1)}_test`;
const urlAdmin = new URL(urlOriginal);
urlAdmin.pathname = '/postgres';
url.pathname = `/${nomeBanco}`;

process.env.DATABASE_URL = url.toString();
process.env.JWT_SECRET = 'segredo-de-teste-com-mais-de-16-caracteres';
process.env.ADMIN_PIN = '123456';

let app;
let pool;
let hoje;
let admin;
let vendedor;
let producao;
let entregador;
let pedidoId;
let produtoId;

async function recriarBanco() {
  const c = new pg.Client({ connectionString: urlAdmin.toString() });
  await c.connect();
  await c.query(`drop database if exists "${nomeBanco}" with (force)`);
  await c.query(`create database "${nomeBanco}"`);
  await c.end();
}

async function entrarComo(login, pin) {
  const agente = request.agent(app);
  const r = await agente.post('/api/auth/entrar').send({ login, pin });
  assert.equal(r.status, 200, `login de ${login}: ${JSON.stringify(r.body)}`);
  return agente;
}

const corpoVenda = (extra = {}) => ({
  cliente: { nome: 'Maria Silva', whatsapp: '(81) 99999-1111', endereco: 'Rua das Flores', endereco_numero: '10', bairro: 'Boa Viagem', cidade: 'Recife' },
  entrega: { data_entrega: hoje, hora_entrega: '08:00', endereco: 'Rua das Flores', endereco_numero: '10', bairro: 'Boa Viagem', cidade: 'Recife' },
  itens: [{ produto_id: produtoId, quantidade: 2 }],
  desconto: 10,
  taxa_entrega: 15,
  mensagem_cartao: 'Feliz aniversário!',
  forma_pagamento: 'pix',
  situacao_pagamento: 'parcial',
  valor_pago: 100,
  ...extra,
});

before(async () => {
  await recriarBanco();
  const { migrar } = await import('../src/migrate.js');
  const db = await import('../src/db.js');
  pool = db.pool;
  await migrar({ silencioso: true });
  const { criarApp } = await import('../src/app.js');
  app = criarApp();
  hoje = (await pool.query('select current_date::text as d')).rows[0].d;
  produtoId = (await pool.query(`select id from produtos where nome = 'Cesta Café da Manhã'`)).rows[0].id;
  admin = await entrarComo('admin', '123456');
});

after(async () => {
  await pool.end();
});

describe('login e sessão', () => {
  test('sem sessão, a API recusa', async () => {
    const r = await request(app).get('/api/painel');
    assert.equal(r.status, 401);
  });

  test('PIN errado é recusado com mensagem em português', async () => {
    const r = await request(app).post('/api/auth/entrar').send({ login: 'admin', pin: '000000' });
    assert.equal(r.status, 401);
    assert.match(r.body.erro, /incorreto/);
  });

  test('depois de 5 erros seguidos o login é bloqueado por um tempo', async () => {
    let ultimo;
    for (let i = 0; i < 6; i += 1) {
      ultimo = await request(app).post('/api/auth/entrar').send({ login: 'bloqueado', pin: '111111' });
    }
    assert.equal(ultimo.status, 429);
  });

  test('o administrador vê quem está logado', async () => {
    const r = await admin.get('/api/auth/eu');
    assert.equal(r.body.perfil, 'administrador');
    assert.equal(r.body.pin_hash, undefined);
  });
});

describe('usuários e perfis', () => {
  test('PIN fora do padrão é recusado', async () => {
    const r = await admin.post('/api/usuarios').send({ nome: 'Teste', login: 'teste', perfil: 'vendedor', pin: '12' });
    assert.equal(r.status, 400);
  });

  test('cria vendedor, produção e entregador', async () => {
    for (const [nome, login, perfil] of [['Vera', 'vera', 'vendedor'], ['Paulo', 'paulo', 'producao'], ['Edu', 'edu', 'entregador']]) {
      const r = await admin.post('/api/usuarios').send({ nome, login, perfil, pin: '4321' });
      assert.equal(r.status, 201, JSON.stringify(r.body));
    }
    vendedor = await entrarComo('vera', '4321');
    producao = await entrarComo('paulo', '4321');
    entregador = await entrarComo('edu', '4321');
  });

  test('vendedor não acessa financeiro, usuários nem relatórios', async () => {
    assert.equal((await vendedor.get('/api/financeiro')).status, 403);
    assert.equal((await vendedor.get('/api/usuarios')).status, 403);
    assert.equal((await vendedor.get('/api/relatorios/vendas?de=2026-01-01&ate=2026-12-31')).status, 403);
  });
});

describe('venda e pagamento', () => {
  test('calcula o total e mostra quanto falta receber', async () => {
    const r = await vendedor.post('/api/pedidos').send(corpoVenda());
    assert.equal(r.status, 201, JSON.stringify(r.body));
    pedidoId = r.body.id;
    // 2 × 149,90 − 10 + 15 = 304,80
    assert.equal(r.body.total, 304.8);
    assert.equal(r.body.pago, 100);
    assert.equal(r.body.falta, 204.8);
    assert.equal(r.body.situacao_pagamento, 'parcial');
    assert.equal(r.body.status, 'recebido');
    assert.equal(r.body.numero_fmt.length, 4);
  });

  test('o cliente é cadastrado junto com a venda e não duplica pelo WhatsApp', async () => {
    await vendedor.post('/api/pedidos').send(corpoVenda({ situacao_pagamento: 'pago' }));
    const r = await vendedor.get('/api/clientes?q=Maria');
    assert.equal(r.body.length, 1);
    assert.equal(r.body[0].whatsapp, '81999991111');
    assert.equal(r.body[0].total_pedidos, 2);
  });

  test('recusa pagamento parcial inválido e desconto maior que os produtos', async () => {
    const a = await vendedor.post('/api/pedidos').send(corpoVenda({ valor_pago: 999 }));
    assert.equal(a.status, 400);
    const b = await vendedor.post('/api/pedidos').send(corpoVenda({ desconto: 5000 }));
    assert.equal(b.status, 400);
  });

  test('registra pagamento, recusa valor acima do que falta e quita o pedido', async () => {
    const passou = await vendedor.post(`/api/pedidos/${pedidoId}/pagamentos`).send({ valor: 500, forma: 'pix' });
    assert.equal(passou.status, 400);
    const ok = await vendedor.post(`/api/pedidos/${pedidoId}/pagamentos`).send({ valor: 204.8, forma: 'dinheiro' });
    assert.equal(ok.status, 201);
    assert.equal(ok.body.falta, 0);
    assert.equal(ok.body.situacao_pagamento, 'pago');
  });
});

describe('permissões por perfil', () => {
  test('entregador não vê valores nem cria venda', async () => {
    const lista = await entregador.get('/api/entregas');
    assert.equal(lista.status, 200);
    assert.ok(lista.body.length >= 1);
    for (const p of lista.body) {
      assert.equal(p.total, undefined);
      assert.equal(p.pago, undefined);
      assert.equal(p.cliente_whatsapp, undefined);
      assert.equal(p.mensagem_cartao, undefined);
      assert.equal(p.itens[0].preco_unitario, undefined);
      assert.ok(p.bairro);
    }
    assert.equal((await entregador.post('/api/pedidos').send(corpoVenda())).status, 403);
    assert.equal((await entregador.get('/api/pedidos')).status, 403);
    assert.equal((await entregador.get('/api/clientes')).status, 403);
  });

  test('produção também não vê valores, mas vê o cartão', async () => {
    const r = await producao.get('/api/pedidos');
    assert.equal(r.status, 200);
    assert.equal(r.body[0].total, undefined);
    assert.equal(r.body[0].mensagem_cartao, 'Feliz aniversário!');
  });

  test('cada perfil só muda os status que lhe cabem', async () => {
    const patch = (agente, status) => agente.patch(`/api/pedidos/${pedidoId}/status`).send({ status });
    assert.equal((await patch(producao, 'entregue')).status, 403);
    assert.equal((await patch(entregador, 'pronto')).status, 403);
    assert.equal((await patch(vendedor, 'em_producao')).status, 403);
    assert.equal((await patch(admin, 'status_inventado')).status, 400);
  });
});

describe('andamento do pedido', () => {
  test('produção, saída e entrega registram data e hora da entrega', async () => {
    const patch = (agente, status) => agente.patch(`/api/pedidos/${pedidoId}/status`).send({ status });
    assert.equal((await patch(producao, 'em_producao')).body.status, 'em_producao');
    assert.equal((await patch(producao, 'pronto')).body.status, 'pronto');
    const saiu = await patch(entregador, 'saiu_entrega');
    assert.equal(saiu.body.status, 'saiu_entrega');
    assert.equal(saiu.body.entregador_nome, 'Edu');
    const entregue = await patch(entregador, 'entregue');
    assert.equal(entregue.body.status, 'entregue');
    assert.ok(entregue.body.entregue_em, 'entregue_em deve ser preenchido');
    assert.ok(Math.abs(Date.now() - Date.parse(entregue.body.entregue_em)) < 60000);
  });

  test('pedido entregue não pode mais ser editado', async () => {
    const r = await vendedor.put(`/api/pedidos/${pedidoId}`).send(corpoVenda());
    assert.equal(r.status, 409);
  });
});

describe('produção, entregas, financeiro e busca', () => {
  test('a produção soma os itens dos pedidos não cancelados da data', async () => {
    const outro = await vendedor.post('/api/pedidos').send(corpoVenda({ itens: [{ produto_id: produtoId, quantidade: 3 }], situacao_pagamento: 'pendente' }));
    assert.equal(outro.status, 201);
    const cancelado = await vendedor.post('/api/pedidos').send(corpoVenda({ itens: [{ produto_id: produtoId, quantidade: 7 }], situacao_pagamento: 'pendente' }));
    await admin.patch(`/api/pedidos/${cancelado.body.id}/status`).send({ status: 'cancelado' });

    const r = await producao.get(`/api/producao?data=${hoje}`);
    const linha = r.body.produtos.find((p) => p.nome === 'Cesta Café da Manhã');
    // pedido 1 (2, entregue) + pedido 2 (2, recebido) + pedido 3 (3, recebido); o cancelado (7) fica de fora
    assert.equal(linha.total, 7);
    assert.equal(linha.a_produzir, 5);
    assert.equal(linha.prontos, 2);
  });

  test('o financeiro bate com os pedidos e ignora cancelados', async () => {
    const r = await admin.get('/api/financeiro');
    // pedidos 1 e 2 de 304,80 e pedido 3 de 454,70 (3 × 149,90 − 10 + 15); o cancelado fica fora
    assert.equal(r.body.resumo.pedidos, 3);
    assert.equal(r.body.resumo.faturamento, 1064.3);
    // pagos: pedidos 1 e 2 por inteiro, nada do pedido 3
    assert.equal(r.body.resumo.recebido, 609.6);
    assert.equal(r.body.resumo.pendente, 454.7);
    assert.equal(r.body.resumo.valor_medio, 354.77);
  });

  test('o painel resume o dia', async () => {
    const r = await admin.get('/api/painel');
    assert.equal(r.body.resumo.pedidos_hoje, 3);
    assert.equal(r.body.resumo.vendas_hoje, 1064.3);
    assert.equal(r.body.resumo.a_receber, 454.7);
    assert.equal(r.body.resumo.entregas_hoje, 3);
    assert.equal(r.body.resumo.entregues_hoje, 1);
    assert.equal(r.body.pendentes.length, 1);
    assert.equal(r.body.ultimos7dias.length, 7);
    assert.equal(r.body.ultimos7dias[6].data, hoje);
    assert.equal(r.body.ultimos7dias[6].valor, 1064.3);
    assert.equal(r.body.ultimos7dias[0].valor, 0);
  });

  test('a busca por "Maria" encontra o cliente e todos os pedidos dela', async () => {
    const r = await vendedor.get('/api/busca?q=Maria');
    assert.equal(r.body.clientes.length, 1);
    assert.equal(r.body.pedidos.length, 4);
    const porTelefone = await vendedor.get('/api/busca?q=99999-1111');
    assert.equal(porTelefone.body.clientes.length, 1);
    const porBairro = await vendedor.get('/api/busca?q=Boa%20Viagem');
    assert.ok(porBairro.body.pedidos.length >= 1);
  });

  test('o relatório de clientes soma o que cada um gastou', async () => {
    const r = await admin.get(`/api/relatorios/clientes?de=${hoje}&ate=${hoje}`);
    assert.equal(r.body.clientes[0].nome, 'Maria Silva');
    assert.equal(r.body.clientes[0].pedidos, 3);
    assert.equal(r.body.clientes[0].gasto, 1064.3);
  });

  test('aniversário de cliente aparece nas próximas datas', async () => {
    const cliente = (await vendedor.get('/api/clientes?q=Maria')).body[0];
    const amanha = new Date(`${hoje}T00:00:00Z`);
    amanha.setUTCDate(amanha.getUTCDate() + 5);
    const dia = amanha.getUTCDate();
    const mes = amanha.getUTCMonth() + 1;
    const add = await vendedor.post(`/api/clientes/${cliente.id}/datas`).send({ descricao: 'Aniversário', dia, mes });
    assert.equal(add.status, 201);
    const r = await vendedor.get('/api/calendario/proximas?dias=10');
    const aviso = r.body.find((a) => a.origem === 'cliente' && a.cliente_nome === 'Maria Silva');
    assert.ok(aviso, 'deve avisar do aniversário');
    assert.equal(aviso.dias, 5);
  });
});

describe('hospedagem: saúde e fotos no banco', () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

  test('o endereço de saúde responde sem login', async () => {
    const r = await request(app).get('/api/saude');
    assert.equal(r.status, 200);
    assert.equal(r.body.ok, true);
  });

  test('só o administrador envia foto, e ela é entregue pelo banco', async () => {
    const negado = await vendedor.post(`/api/produtos/${produtoId}/foto`).attach('foto', png, { filename: 'a.png', contentType: 'image/png' });
    assert.equal(negado.status, 403);

    const ok = await admin.post(`/api/produtos/${produtoId}/foto`).attach('foto', png, { filename: 'a.png', contentType: 'image/png' });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    assert.match(ok.body.foto, /^[0-9a-f-]{36}\.png$/);

    const foto = await request(app).get(`/uploads/${ok.body.foto}`);
    assert.equal(foto.status, 200);
    assert.equal(foto.headers['content-type'], 'image/png');
    assert.deepEqual(foto.body, png);

    // trocar a foto apaga a anterior
    const troca = await admin.post(`/api/produtos/${produtoId}/foto`).attach('foto', png, { filename: 'b.png', contentType: 'image/png' });
    assert.notEqual(troca.body.foto, ok.body.foto);
    assert.equal((await request(app).get(`/uploads/${ok.body.foto}`)).status, 404);
  });

  test('recusa arquivo que não é foto e nomes inválidos', async () => {
    const texto = await admin.post(`/api/produtos/${produtoId}/foto`).attach('foto', Buffer.from('oi'), { filename: 'a.txt', contentType: 'text/plain' });
    assert.equal(texto.status, 400);
    assert.equal((await request(app).get('/uploads/..%2F.env')).status, 404);
  });
});
