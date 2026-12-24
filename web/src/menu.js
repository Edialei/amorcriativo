const TODOS = ['administrador', 'vendedor', 'producao', 'entregador'];

export const MENU = [
  { rota: '/painel', rotulo: 'Painel', icone: 'painel', perfis: ['administrador', 'vendedor'] },
  { rota: '/vendas', rotulo: 'Vendas', icone: 'vendas', perfis: ['administrador', 'vendedor', 'producao'] },
  { rota: '/clientes', rotulo: 'Clientes', icone: 'clientes', perfis: ['administrador', 'vendedor'] },
  { rota: '/produtos', rotulo: 'Produtos', icone: 'produtos', perfis: ['administrador', 'vendedor', 'producao'] },
  { rota: '/producao', rotulo: 'Produção', icone: 'producao', perfis: ['administrador', 'vendedor', 'producao'] },
  { rota: '/entregas', rotulo: 'Entregas', icone: 'entregas', perfis: TODOS },
  { rota: '/financeiro', rotulo: 'Financeiro', icone: 'financeiro', perfis: ['administrador'] },
  { rota: '/relatorios', rotulo: 'Relatórios', icone: 'relatorios', perfis: ['administrador'] },
  { rota: '/calendario', rotulo: 'Calendário', icone: 'calendario', perfis: ['administrador', 'vendedor'] },
  { rota: '/configuracoes', rotulo: 'Configurações', icone: 'configuracoes', perfis: ['administrador'] },
];

export const menuDoPerfil = (perfil) => MENU.filter((m) => m.perfis.includes(perfil));

export const paginaInicial = (perfil) => menuDoPerfil(perfil)[0]?.rota ?? '/entregas';

export const rotuloPerfil = {
  administrador: 'Administrador',
  vendedor: 'Vendedor',
  producao: 'Produção',
  entregador: 'Entregador',
};

export const STATUS_INFO = {
  recebido: { rotulo: 'Pedido recebido', cor: 'amarelo' },
  em_producao: { rotulo: 'Em produção', cor: 'azul' },
  pronto: { rotulo: 'Pedido pronto', cor: 'roxo' },
  saiu_entrega: { rotulo: 'Saiu para entrega', cor: 'laranja' },
  entregue: { rotulo: 'Entregue', cor: 'verde' },
  cancelado: { rotulo: 'Cancelado', cor: 'vermelho' },
};

export const LISTA_STATUS = Object.keys(STATUS_INFO);

// Próximo passo do pedido para cada perfil (o administrador faz todos)
export function proximoPasso(perfil, status) {
  const passos = {
    recebido: { para: 'em_producao', rotulo: 'Iniciar produção', perfis: ['administrador', 'producao'] },
    em_producao: { para: 'pronto', rotulo: 'Marcar como pronto', perfis: ['administrador', 'producao'] },
    pronto: { para: 'saiu_entrega', rotulo: 'Saiu para entrega', perfis: ['administrador', 'entregador'] },
    saiu_entrega: { para: 'entregue', rotulo: 'Marcar como entregue', perfis: ['administrador', 'entregador'] },
  };
  const passo = passos[status];
  return passo && passo.perfis.includes(perfil) ? passo : null;
}
