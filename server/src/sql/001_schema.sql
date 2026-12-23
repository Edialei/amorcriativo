-- Esquema inicial do sistema da Amor Criativo PE

create table usuarios (
  id serial primary key,
  nome text not null,
  login text not null unique,
  pin_hash text not null,
  perfil text not null check (perfil in ('administrador', 'vendedor', 'producao', 'entregador')),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create table categorias (
  id serial primary key,
  nome text not null unique
);

create table produtos (
  id serial primary key,
  nome text not null unique,
  descricao text not null default '',
  preco numeric(10,2) not null check (preco >= 0),
  categoria_id int references categorias(id) on delete set null,
  foto text,
  disponivel boolean not null default true,
  criado_em timestamptz not null default now()
);

create table clientes (
  id serial primary key,
  nome text not null,
  whatsapp text not null unique,
  endereco text not null default '',
  endereco_numero text not null default '',
  complemento text not null default '',
  bairro text not null default '',
  cidade text not null default 'Recife',
  referencia text not null default '',
  observacoes text not null default '',
  criado_em timestamptz not null default now()
);

create table datas_clientes (
  id serial primary key,
  cliente_id int not null references clientes(id) on delete cascade,
  descricao text not null default 'Aniversário',
  dia smallint not null check (dia between 1 and 31),
  mes smallint not null check (mes between 1 and 12),
  unique (cliente_id, descricao, dia, mes)
);

create sequence pedidos_numero_seq start 1;

create table pedidos (
  id serial primary key,
  numero int not null unique default nextval('pedidos_numero_seq'),
  cliente_id int not null references clientes(id),
  vendedor_id int references usuarios(id),
  entregador_id int references usuarios(id),
  data_venda date not null default current_date,
  data_entrega date not null,
  hora_entrega time,
  destinatario text not null default '',
  endereco text not null default '',
  endereco_numero text not null default '',
  complemento text not null default '',
  bairro text not null default '',
  cidade text not null default '',
  referencia text not null default '',
  subtotal numeric(10,2) not null check (subtotal >= 0),
  desconto numeric(10,2) not null default 0 check (desconto >= 0),
  taxa_entrega numeric(10,2) not null default 0 check (taxa_entrega >= 0),
  total numeric(10,2) not null check (total >= 0),
  mensagem_cartao text not null default '',
  personalizacao text not null default '',
  observacoes text not null default '',
  forma_pagamento text not null default 'pix'
    check (forma_pagamento in ('pix', 'dinheiro', 'credito', 'debito', 'outro')),
  status text not null default 'recebido'
    check (status in ('recebido', 'em_producao', 'pronto', 'saiu_entrega', 'entregue', 'cancelado')),
  entregue_em timestamptz,
  criado_em timestamptz not null default now()
);
create index pedidos_data_entrega_idx on pedidos (data_entrega);
create index pedidos_data_venda_idx on pedidos (data_venda);
create index pedidos_cliente_idx on pedidos (cliente_id);

create table itens_pedido (
  id serial primary key,
  pedido_id int not null references pedidos(id) on delete cascade,
  produto_id int references produtos(id) on delete set null,
  nome text not null,
  preco_unitario numeric(10,2) not null check (preco_unitario >= 0),
  quantidade int not null check (quantidade > 0)
);
create index itens_pedido_pedido_idx on itens_pedido (pedido_id);

create table pagamentos (
  id serial primary key,
  pedido_id int not null references pedidos(id) on delete cascade,
  valor numeric(10,2) not null check (valor > 0),
  forma text not null check (forma in ('pix', 'dinheiro', 'credito', 'debito', 'outro')),
  pago_em timestamptz not null default now(),
  usuario_id int references usuarios(id)
);
create index pagamentos_pedido_idx on pagamentos (pedido_id);

create table eventos_calendario (
  id serial primary key,
  titulo text not null,
  data date not null,
  tipo text not null default 'comemorativa' check (tipo in ('comemorativa', 'campanha')),
  recorrente boolean not null default false,
  unique (titulo, data)
);

create table configuracoes (
  chave text primary key,
  valor text not null
);
