-- Dados iniciais. Os preços são exemplos: ajuste na tela Produtos.

insert into categorias (nome) values
  ('Cestas de café da manhã'),
  ('Cestas especiais'),
  ('Buquês'),
  ('Outros')
on conflict do nothing;

insert into produtos (nome, descricao, preco, categoria_id) values
  ('Cesta Café da Manhã', 'Cesta de café da manhã completa.', 149.90, (select id from categorias where nome = 'Cestas de café da manhã')),
  ('Cesta Café da Manhã Premium', 'Café da manhã premium com itens selecionados.', 229.90, (select id from categorias where nome = 'Cestas de café da manhã')),
  ('Cesta de Guloseimas', 'Chocolates, doces e petiscos.', 129.90, (select id from categorias where nome = 'Cestas especiais')),
  ('Cesta Romântica', 'Cesta para surpreender quem você ama.', 189.90, (select id from categorias where nome = 'Cestas especiais')),
  ('Cesta Personalizada', 'Montada sob medida. Informe o valor combinado no pedido.', 199.90, (select id from categorias where nome = 'Cestas especiais')),
  ('Cesta Premium com Whisky e Petiscos', 'Cesta premium com whisky e petiscos.', 389.90, (select id from categorias where nome = 'Cestas especiais')),
  ('Buquê de Rosas', 'Buquê de rosas vermelhas.', 139.90, (select id from categorias where nome = 'Buquês')),
  ('Buquê com 15 Rosas', 'Buquê com 15 rosas.', 189.90, (select id from categorias where nome = 'Buquês')),
  ('Buquê de Girassóis', 'Buquê de girassóis.', 119.90, (select id from categorias where nome = 'Buquês')),
  ('Buquê Misto', 'Buquê com flores variadas.', 129.90, (select id from categorias where nome = 'Buquês'))
on conflict do nothing;

insert into eventos_calendario (titulo, data, tipo, recorrente) values
  ('Ano Novo', '2027-01-01', 'comemorativa', true),
  ('Dia Internacional da Mulher', '2027-03-08', 'comemorativa', true),
  ('Páscoa', '2027-03-28', 'campanha', false),
  ('Dia das Mães', '2027-05-09', 'campanha', false),
  ('Dia dos Namorados', '2027-06-12', 'campanha', true),
  ('Dia dos Avós', '2027-07-26', 'comemorativa', true),
  ('Dia dos Pais', '2027-08-08', 'campanha', false),
  ('Dia das Crianças', '2027-10-12', 'comemorativa', true),
  ('Black Friday', '2027-11-26', 'campanha', false),
  ('Natal', '2027-12-25', 'campanha', true)
on conflict do nothing;

insert into configuracoes (chave, valor) values
  ('msg_confirmado', 'Olá, {nome}! 💕 Seu pedido da Amor Criativo PE foi confirmado com sucesso!'),
  ('msg_saiu', 'Olá, {nome}! 🎁 Seu presente já saiu para entrega. Em breve chegará até você!'),
  ('msg_entregue', 'Seu pedido foi entregue! ❤️ Esperamos que esse presente torne o dia de alguém ainda mais especial.')
on conflict do nothing;
