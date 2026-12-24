import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useDados } from '../hooks.js';
import {
  brl, dataBR, dataHoraBR, diaDaSemana, lerValor, rotuloForma, telefone,
} from '../fmt.js';
import {
  AcoesStatus, BotoesWhatsapp, Campo, Estado, EntregueEm, SeloPagamento, StatusBadge, TituloPagina, useAviso,
} from '../ui.jsx';

function Linha({ rotulo, children }) {
  if (children === undefined || children === null || children === '') return null;
  return (
    <div className="linha-info">
      <dt>{rotulo}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function enderecoCompleto(p) {
  const rua = [p.endereco, p.endereco_numero].filter(Boolean).join(', ');
  return [rua, p.complemento, p.bairro, p.cidade].filter(Boolean).join(' · ');
}

function Pagamentos({ pedido, aoMudar }) {
  const { usuario } = useAuth();
  const [valor, setValor] = useState('');
  const [forma, setForma] = useState(pedido.forma_pagamento);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const gestao = ['administrador', 'vendedor'].includes(usuario.perfil);
  const avisar = useAviso();

  async function registrar(e, quanto = lerValor(valor)) {
    e?.preventDefault();
    setErro('');
    setOcupado(true);
    try {
      await api.post(`/pedidos/${pedido.id}/pagamentos`, { valor: quanto, forma });
      setValor('');
      avisar('Pagamento registrado.');
      aoMudar();
    } catch (err) {
      setErro(err.message);
    } finally {
      setOcupado(false);
    }
  }

  async function remover(id) {
    if (!window.confirm('Remover este pagamento?')) return;
    try {
      await api.del(`/pedidos/${pedido.id}/pagamentos/${id}`);
      aoMudar();
    } catch (err) {
      setErro(err.message);
    }
  }

  return (
    <section className="secao">
      <h2>Pagamento</h2>
      <div className="resumo-pagamento">
        <div><span>Total</span><strong>{brl(pedido.total)}</strong></div>
        <div><span>Recebido</span><strong>{brl(pedido.pago)}</strong></div>
        <div className={pedido.falta > 0 ? 'falta' : ''}><span>Falta receber</span><strong>{brl(pedido.falta)}</strong></div>
        <SeloPagamento situacao={pedido.situacao_pagamento} />
      </div>
      {pedido.pagamentos?.length > 0 && (
        <ul className="lista-simples">
          {pedido.pagamentos.map((g) => (
            <li key={g.id} className="linha-pagamento">
              <span>{dataHoraBR(g.pago_em)} · {rotuloForma[g.forma]}</span>
              <b>{brl(g.valor)}</b>
              {usuario.perfil === 'administrador' && (
                <button type="button" className="botao-texto" onClick={() => remover(g.id)}>Remover</button>
              )}
            </li>
          ))}
        </ul>
      )}
      {gestao && pedido.falta > 0 && pedido.status !== 'cancelado' && (
        <form className="grade-campos" onSubmit={registrar}>
          <Campo rotulo="Valor recebido (R$)">
            <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} required />
          </Campo>
          <Campo rotulo="Forma">
            <select value={forma} onChange={(e) => setForma(e.target.value)}>
              {Object.entries(rotuloForma).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
            </select>
          </Campo>
          <div className="grupo-botoes">
            <button type="submit" className="botao botao-principal" disabled={ocupado}>Registrar pagamento</button>
            <button type="button" className="botao botao-turquesa" disabled={ocupado} onClick={() => registrar(null, pedido.falta)}>
              Receber o restante ({brl(pedido.falta)})
            </button>
          </div>
        </form>
      )}
      {erro && <p className="texto-erro" role="alert">{erro}</p>}
    </section>
  );
}

function Entregador({ pedido, aoMudar }) {
  const { dados } = useDados(() => api.get('/usuarios/entregadores'));
  const [erro, setErro] = useState('');

  async function escolher(e) {
    setErro('');
    try {
      await api.patch(`/pedidos/${pedido.id}/entregador`, { entregador_id: e.target.value || null });
      aoMudar();
    } catch (err) {
      setErro(err.message);
    }
  }

  return (
    <Campo rotulo="Entregador responsável">
      <select value={pedido.entregador_id ?? ''} onChange={escolher} disabled={!dados}>
        <option value="">Sem entregador definido</option>
        {dados?.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
      </select>
      {erro && <span className="texto-erro">{erro}</span>}
    </Campo>
  );
}

export default function PedidoDetalhe() {
  const { id } = useParams();
  const { usuario } = useAuth();
  const { dados: p, erro, carregando, recarregar } = useDados(() => api.get(`/pedidos/${id}`), [id]);
  const gestao = ['administrador', 'vendedor'].includes(usuario.perfil);
  const finalizado = p && ['entregue', 'cancelado'].includes(p.status);

  return (
    <Estado dados={p} erro={erro} carregando={carregando} aoTentar={recarregar}>
      {p && (
        <>
          <TituloPagina titulo={`Pedido #${p.numero_fmt}`}>
            <StatusBadge status={p.status} />
            {gestao && !finalizado && <Link to={`/vendas/${p.id}/editar`} className="botao botao-claro">Editar</Link>}
          </TituloPagina>
          <Link to="/vendas" className="link-voltar">← Voltar para vendas</Link>

          <section className="secao">
            <h2>Andamento</h2>
            <EntregueEm pedido={p} />
            <AcoesStatus pedido={p} aoMudar={recarregar} grande />
            {gestao && p.status !== 'cancelado' && <Entregador pedido={p} aoMudar={recarregar} />}
            {gestao && <BotoesWhatsapp pedido={p} />}
          </section>

          <div className="duas-colunas">
            <section className="secao">
              <h2>Cliente</h2>
              <dl className="lista-info">
                <Linha rotulo="Nome">
                  {gestao ? <Link to={`/clientes/${p.cliente_id}`}>{p.cliente_nome}</Link> : p.cliente_nome}
                </Linha>
                {gestao && <Linha rotulo="WhatsApp">{telefone(p.cliente_whatsapp)}</Linha>}
                <Linha rotulo="Venda feita em">{dataBR(p.data_venda)}</Linha>
              </dl>
            </section>

            <section className="secao">
              <h2>Entrega</h2>
              <dl className="lista-info">
                <Linha rotulo="Data">{`${dataBR(p.data_entrega)} (${diaDaSemana(p.data_entrega)})${p.hora_entrega ? ` às ${p.hora_entrega}` : ''}`}</Linha>
                <Linha rotulo="Quem recebe">{p.destinatario}</Linha>
                <Linha rotulo="Endereço">{enderecoCompleto(p)}</Linha>
                <Linha rotulo="Referência">{p.referencia}</Linha>
                <Linha rotulo="Entregador">{p.entregador_nome}</Linha>
              </dl>
            </section>
          </div>

          <section className="secao">
            <h2>Produtos</h2>
            <ul className="lista-simples">
              {p.itens.map((i) => (
                <li key={i.id} className="linha-item">
                  <span>{i.quantidade}× {i.nome}</span>
                  {i.preco_unitario !== undefined && <b>{brl(i.quantidade * i.preco_unitario)}</b>}
                </li>
              ))}
            </ul>
            {p.total !== undefined && (
              <dl className="lista-info totais">
                <Linha rotulo="Produtos">{brl(p.subtotal)}</Linha>
                {p.desconto > 0 && <Linha rotulo="Desconto">− {brl(p.desconto)}</Linha>}
                {p.taxa_entrega > 0 && <Linha rotulo="Taxa de entrega">{brl(p.taxa_entrega)}</Linha>}
                <Linha rotulo="Total"><b>{brl(p.total)}</b></Linha>
              </dl>
            )}
          </section>

          {(p.mensagem_cartao || p.personalizacao || p.observacoes) && (
            <section className="secao">
              <h2>Detalhes do presente</h2>
              {p.mensagem_cartao && (
                <>
                  <h3>Mensagem do cartão</h3>
                  <blockquote className="cartao-mensagem">{p.mensagem_cartao}</blockquote>
                </>
              )}
              {p.personalizacao && (<><h3>Personalização</h3><p className="texto-quebra">{p.personalizacao}</p></>)}
              {p.observacoes && (<><h3>Observações</h3><p className="texto-quebra">{p.observacoes}</p></>)}
            </section>
          )}

          {p.total !== undefined && <Pagamentos pedido={p} aoMudar={recarregar} />}
        </>
      )}
    </Estado>
  );
}
