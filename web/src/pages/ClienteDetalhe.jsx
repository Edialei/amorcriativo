import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useDados } from '../hooks.js';
import { brl, dataBR, linkWhatsapp, telefone } from '../fmt.js';
import { Campo, Estado, Modal, PedidoCartao, TituloPagina, resumoItens } from '../ui.jsx';
import { FormCliente } from './Clientes.jsx';
import Icone from '../icones.jsx';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

function DatasImportantes({ cliente, aoMudar }) {
  const [descricao, setDescricao] = useState('Aniversário');
  const [dia, setDia] = useState('');
  const [mes, setMes] = useState('1');
  const [erro, setErro] = useState('');

  async function adicionar(e) {
    e.preventDefault();
    setErro('');
    try {
      await api.post(`/clientes/${cliente.id}/datas`, { descricao, dia: Number(dia), mes: Number(mes) });
      setDia('');
      aoMudar();
    } catch (err) {
      setErro(err.message);
    }
  }

  async function remover(id) {
    await api.del(`/clientes/${cliente.id}/datas/${id}`);
    aoMudar();
  }

  return (
    <section className="secao">
      <h2>Datas importantes</h2>
      {cliente.datas.length === 0 && <p className="aviso-estado">Nenhuma data cadastrada.</p>}
      <ul className="lista-simples">
        {cliente.datas.map((d) => (
          <li key={d.id} className="linha-pagamento">
            <span><Icone nome="bolo" tamanho={16} /> {d.descricao} · {String(d.dia).padStart(2, '0')}/{String(d.mes).padStart(2, '0')}</span>
            <button type="button" className="botao-texto" onClick={() => remover(d.id)}>Remover</button>
          </li>
        ))}
      </ul>
      <form className="grade-campos" onSubmit={adicionar}>
        <Campo rotulo="O que é"><input value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={60} required /></Campo>
        <Campo rotulo="Dia"><input type="number" min="1" max="31" value={dia} onChange={(e) => setDia(e.target.value)} required /></Campo>
        <Campo rotulo="Mês">
          <select value={mes} onChange={(e) => setMes(e.target.value)}>
            {MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
        </Campo>
        <button type="submit" className="botao botao-turquesa">Adicionar data</button>
      </form>
      {erro && <p className="texto-erro" role="alert">{erro}</p>}
    </section>
  );
}

export default function ClienteDetalhe() {
  const { id } = useParams();
  const { usuario } = useAuth();
  const navegar = useNavigate();
  const { dados: c, erro, carregando, recarregar } = useDados(() => api.get(`/clientes/${id}`), [id]);
  const [editando, setEditando] = useState(false);

  async function excluir() {
    if (!window.confirm(`Excluir o cadastro de ${c.nome}?`)) return;
    try {
      await api.del(`/clientes/${id}`);
      navegar('/clientes');
    } catch (err) {
      window.alert(err.message);
    }
  }

  return (
    <Estado dados={c} erro={erro} carregando={carregando} aoTentar={recarregar}>
      {c && (
        <>
          <TituloPagina titulo={c.nome}>
            <button type="button" className="botao botao-claro" onClick={() => setEditando(true)}>Editar</button>
            {usuario.perfil === 'administrador' && c.pedidos.length === 0 && (
              <button type="button" className="botao botao-claro" onClick={excluir}>Excluir</button>
            )}
          </TituloPagina>
          <Link to="/clientes" className="link-voltar">← Voltar para clientes</Link>

          <section className="grade-resumo">
            <div className="bloco-resumo"><span className="bloco-rotulo">Total de pedidos</span><strong className="bloco-valor">{c.total_pedidos}</strong></div>
            <div className="bloco-resumo bloco-destaque"><span className="bloco-rotulo">Total comprado</span><strong className="bloco-valor">{brl(c.total_comprado)}</strong></div>
            {c.ultimo && (
              <div className="bloco-resumo bloco-largo">
                <span className="bloco-rotulo">Último pedido</span>
                <strong className="bloco-valor bloco-texto">{dataBR(c.ultimo.data_venda)} — {resumoItens(c.ultimo.itens)} — {brl(c.ultimo.total)}</strong>
              </div>
            )}
          </section>

          <div className="duas-colunas">
            <section className="secao">
              <h2>Contato e endereço</h2>
              <dl className="lista-info">
                <div className="linha-info"><dt>WhatsApp</dt><dd>
                  <a href={linkWhatsapp(c.whatsapp, `Olá, ${c.nome.split(' ')[0]}! 💕`)} target="_blank" rel="noopener noreferrer">{telefone(c.whatsapp)}</a>
                </dd></div>
                <div className="linha-info"><dt>Endereço</dt><dd>{[c.endereco, c.endereco_numero].filter(Boolean).join(', ') || '—'}</dd></div>
                {c.complemento && <div className="linha-info"><dt>Complemento</dt><dd>{c.complemento}</dd></div>}
                <div className="linha-info"><dt>Bairro</dt><dd>{c.bairro || '—'} · {c.cidade}</dd></div>
                {c.referencia && <div className="linha-info"><dt>Referência</dt><dd>{c.referencia}</dd></div>}
                <div className="linha-info"><dt>Cliente desde</dt><dd>{dataBR(c.criado_em)}</dd></div>
              </dl>
              {c.observacoes && (<><h3>Observações</h3><p className="texto-quebra">{c.observacoes}</p></>)}
            </section>
            <DatasImportantes cliente={c} aoMudar={recarregar} />
          </div>

          <section className="secao">
            <h2>Histórico de pedidos</h2>
            {c.pedidos.length === 0
              ? <p className="aviso-estado">Este cliente ainda não fez pedidos.</p>
              : <div className="grade-cartoes">{c.pedidos.map((p) => <PedidoCartao key={p.id} pedido={p} />)}</div>}
          </section>

          {editando && (
            <Modal titulo="Editar cliente" aoFechar={() => setEditando(false)}>
              <FormCliente inicial={c} aoCancelar={() => setEditando(false)} aoSalvar={() => { setEditando(false); recarregar(); }} />
            </Modal>
          )}
        </>
      )}
    </Estado>
  );
}
