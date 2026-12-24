import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useDados } from '../hooks.js';
import { brl, diaMesBR, dataBR, diaDaSemana } from '../fmt.js';
import { Estado, PedidoCartao, TituloPagina, resumoItens } from '../ui.jsx';
import Icone from '../icones.jsx';

function Bloco({ rotulo, valor, destaque, dica }) {
  return (
    <div className={`bloco-resumo ${destaque ? 'bloco-destaque' : ''}`}>
      <span className="bloco-rotulo">{rotulo}</span>
      <strong className="bloco-valor">{valor}</strong>
      {dica && <span className="bloco-dica">{dica}</span>}
    </div>
  );
}

function fraseAviso(a) {
  const quando = a.dias === 0 ? 'hoje' : a.dias === 1 ? 'amanhã' : `em ${a.dias} dias`;
  if (a.origem === 'cliente') {
    const eAniversario = a.titulo.toLowerCase().startsWith('anivers');
    return eAniversario
      ? `${a.cliente_nome} faz aniversário ${quando}.`
      : `${a.cliente_nome}: ${a.titulo} ${quando}.`;
  }
  return `${a.titulo} ${quando}.`;
}

export default function Painel() {
  const { dados, erro, carregando, recarregar } = useDados(() => api.get('/painel'));

  return (
    <>
      <TituloPagina titulo="Painel">
        <Link to="/vendas/nova" className="botao botao-principal botao-grande">+ Nova venda</Link>
      </TituloPagina>
      <Estado dados={dados} erro={erro} carregando={carregando} aoTentar={recarregar}>
        {dados && (
          <>
            <section aria-label="Resumo do dia" className="grade-resumo">
              <Bloco rotulo="Vendas de hoje" valor={brl(dados.resumo.vendas_hoje)} destaque dica={`${brl(dados.resumo.vendas_mes)} no mês`} />
              <Bloco rotulo="Pedidos de hoje" valor={dados.resumo.pedidos_hoje} />
              <Bloco rotulo="A receber" valor={brl(dados.resumo.a_receber)} dica="de todos os pedidos" />
              <Bloco
                rotulo="Entregas de hoje"
                valor={dados.resumo.entregas_hoje}
                dica={`${dados.resumo.entregues_hoje} já entregue(s)`}
              />
            </section>

            {dados.avisos.length > 0 && (
              <section className="secao">
                <h2>Datas chegando</h2>
                <ul className="lista-simples">
                  {dados.avisos.map((a) => (
                    <li key={`${a.origem}-${a.titulo}-${a.cliente_id ?? ''}-${a.data}`} className="aviso-data">
                      <Icone nome={a.origem === 'cliente' ? 'sino' : 'estrela'} tamanho={18} />
                      <span>{fraseAviso(a)}</span>
                      <small>{diaMesBR(a.data)}</small>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <div className="duas-colunas">
              <section className="secao">
                <h2>Pedidos de hoje</h2>
                {dados.pedidosHoje.length === 0
                  ? <p className="aviso-estado">Nenhum pedido registrado hoje ainda.</p>
                  : dados.pedidosHoje.map((p) => <PedidoCartao key={p.id} pedido={p} />)}
              </section>

              <section className="secao">
                <h2>Entregas de hoje</h2>
                {dados.entregasHoje.length === 0
                  ? <p className="aviso-estado">Nenhuma entrega marcada para hoje.</p>
                  : (
                    <ul className="lista-entregas-resumo">
                      {dados.entregasHoje.map((p) => (
                        <li key={p.id}>
                          <span className="hora">{p.hora_entrega ?? 'Sem hora'}</span>
                          <Link to={`/vendas/${p.id}`}>
                            <b>{p.cliente_nome}</b> · {p.bairro || 'sem bairro'}
                            <small>{resumoItens(p.itens)}</small>
                          </Link>
                          <span className={`ponto-status ponto-${p.status}`} title={p.status} />
                        </li>
                      ))}
                    </ul>
                  )}
                <Link to="/entregas" className="link-ver-mais">Ver todas as entregas</Link>
              </section>
            </div>

            <section className="secao">
              <h2>Quem ainda não pagou</h2>
              {dados.pendentes.length === 0
                ? <p className="aviso-estado">Tudo pago. Nenhum pedido pendente.</p>
                : (
                  <ul className="lista-simples">
                    {dados.pendentes.map((p) => (
                      <li key={p.id} className="linha-pendente">
                        <Link to={`/vendas/${p.id}`}>
                          <b>#{p.numero_fmt} · {p.cliente_nome}</b>
                          <small>
                            Entrega {dataBR(p.data_entrega)} ({diaDaSemana(p.data_entrega)})
                          </small>
                        </Link>
                        <strong className="texto-erro">{brl(p.falta)}</strong>
                      </li>
                    ))}
                  </ul>
                )}
              <Link to="/vendas?pendente=1" className="link-ver-mais">Ver todos os pendentes</Link>
            </section>
          </>
        )}
      </Estado>
    </>
  );
}
