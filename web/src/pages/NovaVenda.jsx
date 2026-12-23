import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useDados, useDebounce } from '../hooks.js';
import { brl, hoje, lerValor, rotuloForma, telefone, valorParaCampo } from '../fmt.js';
import { Campo, Carregando, Erro, TituloPagina } from '../ui.jsx';

const CLIENTE_VAZIO = {
  id: null, nome: '', whatsapp: '', endereco: '', endereco_numero: '', complemento: '', bairro: '', cidade: 'Recife', referencia: '',
};
const ENTREGA_VAZIA = { destinatario: '', endereco: '', endereco_numero: '', complemento: '', bairro: '', cidade: 'Recife', referencia: '' };

function BuscaCliente({ aoEscolher }) {
  const [texto, setTexto] = useState('');
  const termo = useDebounce(texto.trim());
  const [resultados, setResultados] = useState([]);

  useEffect(() => {
    let ativo = true;
    if (termo.length < 2) {
      setResultados([]);
      return undefined;
    }
    api.get('/clientes', { q: termo }).then((r) => ativo && setResultados(r.slice(0, 6))).catch(() => {});
    return () => {
      ativo = false;
    };
  }, [termo]);

  return (
    <div className="busca-cliente">
      <Campo rotulo="Já é cliente? Busque pelo nome ou WhatsApp">
        <input
          type="search"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Digite para buscar"
        />
      </Campo>
      {resultados.length > 0 && (
        <ul className="resultados-busca">
          {resultados.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => {
                  aoEscolher(c);
                  setTexto('');
                  setResultados([]);
                }}
              >
                <b>{c.nome}</b>
                <small>{telefone(c.whatsapp)}{c.bairro ? ` · ${c.bairro}` : ''}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function NovaVenda() {
  const { id } = useParams();
  const editando = Boolean(id);
  const navegar = useNavigate();

  const produtos = useDados(() => api.get('/produtos', { disponiveis: '1' }));
  const original = useDados(async () => {
    if (!editando) return null;
    const pedido = await api.get(`/pedidos/${id}`);
    const cliente = await api.get(`/clientes/${pedido.cliente_id}`);
    return { pedido, cliente };
  }, [id]);

  const [cliente, setCliente] = useState(CLIENTE_VAZIO);
  const [mesmoEndereco, setMesmoEndereco] = useState(true);
  const [entrega, setEntrega] = useState(ENTREGA_VAZIA);
  const [dataEntrega, setDataEntrega] = useState(hoje());
  const [horaEntrega, setHoraEntrega] = useState('');
  const [itens, setItens] = useState([]);
  const [desconto, setDesconto] = useState('');
  const [taxa, setTaxa] = useState('');
  const [cartao, setCartao] = useState('');
  const [personalizacao, setPersonalizacao] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [forma, setForma] = useState('pix');
  const [situacao, setSituacao] = useState('pendente');
  const [valorPago, setValorPago] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  // Preenche o formulário ao editar um pedido existente
  useEffect(() => {
    const o = original.dados;
    if (!o) return;
    const { pedido, cliente: c } = o;
    setCliente({ ...CLIENTE_VAZIO, ...c });
    const igual = ['endereco', 'endereco_numero', 'complemento', 'bairro', 'cidade', 'referencia']
      .every((k) => (pedido[k] ?? '') === (c[k] ?? ''));
    setMesmoEndereco(igual);
    setEntrega({
      destinatario: pedido.destinatario, endereco: pedido.endereco, endereco_numero: pedido.endereco_numero,
      complemento: pedido.complemento, bairro: pedido.bairro, cidade: pedido.cidade, referencia: pedido.referencia,
    });
    setDataEntrega(pedido.data_entrega);
    setHoraEntrega(pedido.hora_entrega ?? '');
    setItens(pedido.itens.filter((i) => i.produto_id).map((i) => ({
      produto_id: i.produto_id, nome: i.nome, quantidade: i.quantidade, preco_unitario: valorParaCampo(i.preco_unitario),
    })));
    setDesconto(pedido.desconto ? valorParaCampo(pedido.desconto) : '');
    setTaxa(pedido.taxa_entrega ? valorParaCampo(pedido.taxa_entrega) : '');
    setCartao(pedido.mensagem_cartao);
    setPersonalizacao(pedido.personalizacao);
    setObservacoes(pedido.observacoes);
    setForma(pedido.forma_pagamento);
  }, [original.dados]);

  const subtotal = useMemo(
    () => itens.reduce((s, i) => s + lerValor(i.preco_unitario) * (Number(i.quantidade) || 0), 0),
    [itens],
  );
  const total = Math.max(0, subtotal - lerValor(desconto) + lerValor(taxa));
  const pagoAgora = situacao === 'pago' ? total : situacao === 'parcial' ? lerValor(valorPago) : 0;
  const falta = Math.max(0, total - pagoAgora);

  const setC = (campo) => (e) => setCliente((c) => ({ ...c, [campo]: e.target.value }));
  const setE = (campo) => (e) => setEntrega((x) => ({ ...x, [campo]: e.target.value }));

  function escolherCliente(c) {
    setCliente({ ...CLIENTE_VAZIO, ...c });
  }

  function adicionarProduto(e) {
    const produto = produtos.dados?.find((p) => p.id === Number(e.target.value));
    e.target.value = '';
    if (!produto) return;
    setItens((lista) => {
      const existente = lista.find((i) => i.produto_id === produto.id);
      if (existente) return lista.map((i) => (i === existente ? { ...i, quantidade: Number(i.quantidade) + 1 } : i));
      return [...lista, { produto_id: produto.id, nome: produto.nome, quantidade: 1, preco_unitario: valorParaCampo(produto.preco) }];
    });
  }

  const alterarItem = (indice, campo, valor) => setItens((l) => l.map((i, n) => (n === indice ? { ...i, [campo]: valor } : i)));
  const removerItem = (indice) => setItens((l) => l.filter((_, n) => n !== indice));

  async function salvar(e) {
    e.preventDefault();
    setErro('');
    if (itens.length === 0) {
      setErro('Adicione pelo menos um produto ao pedido.');
      return;
    }
    if (!editando && situacao === 'parcial' && (pagoAgora <= 0 || pagoAgora >= total)) {
      setErro('No pagamento parcial, informe um valor maior que zero e menor que o total.');
      return;
    }
    const endereco = mesmoEndereco
      ? { endereco: cliente.endereco, endereco_numero: cliente.endereco_numero, complemento: cliente.complemento, bairro: cliente.bairro, cidade: cliente.cidade, referencia: cliente.referencia }
      : entrega;
    const corpo = {
      cliente: { ...cliente, id: cliente.id ?? undefined },
      entrega: {
        destinatario: entrega.destinatario,
        ...endereco,
        data_entrega: dataEntrega,
        hora_entrega: horaEntrega,
      },
      itens: itens.map((i) => ({ produto_id: i.produto_id, quantidade: Number(i.quantidade), preco_unitario: lerValor(i.preco_unitario) })),
      desconto: lerValor(desconto),
      taxa_entrega: lerValor(taxa),
      mensagem_cartao: cartao,
      personalizacao,
      observacoes,
      forma_pagamento: forma,
    };
    if (!editando) {
      corpo.situacao_pagamento = situacao;
      corpo.valor_pago = pagoAgora;
    }

    setSalvando(true);
    try {
      const pedido = editando ? await api.put(`/pedidos/${id}`, corpo) : await api.post('/pedidos', corpo);
      navegar(`/vendas/${pedido.id}`);
    } catch (err) {
      setErro(err.message);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSalvando(false);
    }
  }

  if (editando && original.carregando && !original.dados) return <Carregando />;
  if (editando && original.erro) return <Erro mensagem={original.erro} aoTentar={original.recarregar} />;

  return (
    <form onSubmit={salvar} className="formulario-venda">
      <TituloPagina titulo={editando ? `Editar pedido #${String(original.dados?.pedido.numero ?? '').padStart(4, '0')}` : 'Nova venda'} />
      <Erro mensagem={erro} />

      <fieldset className="secao">
        <legend>Dados do cliente</legend>
        {!editando && <BuscaCliente aoEscolher={escolherCliente} />}
        <div className="grade-campos">
          <Campo rotulo="Nome completo" className="largo">
            <input value={cliente.nome} onChange={setC('nome')} required maxLength={120} autoComplete="off" />
          </Campo>
          <Campo rotulo="WhatsApp" dica="Com DDD, só números">
            <input value={cliente.whatsapp} onChange={setC('whatsapp')} required inputMode="tel" placeholder="81999999999" autoComplete="off" />
          </Campo>
          <Campo rotulo="Endereço" className="largo">
            <input value={cliente.endereco} onChange={setC('endereco')} maxLength={200} />
          </Campo>
          <Campo rotulo="Número">
            <input value={cliente.endereco_numero} onChange={setC('endereco_numero')} maxLength={20} />
          </Campo>
          <Campo rotulo="Complemento">
            <input value={cliente.complemento} onChange={setC('complemento')} maxLength={100} />
          </Campo>
          <Campo rotulo="Bairro">
            <input value={cliente.bairro} onChange={setC('bairro')} maxLength={80} />
          </Campo>
          <Campo rotulo="Cidade">
            <input value={cliente.cidade} onChange={setC('cidade')} maxLength={80} />
          </Campo>
          <Campo rotulo="Ponto de referência" className="largo">
            <input value={cliente.referencia} onChange={setC('referencia')} maxLength={200} />
          </Campo>
        </div>
      </fieldset>

      <fieldset className="secao">
        <legend>Entrega</legend>
        <div className="grade-campos">
          <Campo rotulo="Data da entrega">
            <input type="date" value={dataEntrega} onChange={(e) => setDataEntrega(e.target.value)} required />
          </Campo>
          <Campo rotulo="Horário">
            <input type="time" value={horaEntrega} onChange={(e) => setHoraEntrega(e.target.value)} />
          </Campo>
          <Campo rotulo="Quem vai receber (se for outra pessoa)" className="largo">
            <input value={entrega.destinatario} onChange={setE('destinatario')} maxLength={120} />
          </Campo>
        </div>
        <label className="filtro-marcar">
          <input type="checkbox" checked={mesmoEndereco} onChange={(e) => setMesmoEndereco(e.target.checked)} />
          Entregar no endereço do cliente
        </label>
        {!mesmoEndereco && (
          <div className="grade-campos">
            <Campo rotulo="Endereço da entrega" className="largo">
              <input value={entrega.endereco} onChange={setE('endereco')} maxLength={200} required />
            </Campo>
            <Campo rotulo="Número"><input value={entrega.endereco_numero} onChange={setE('endereco_numero')} maxLength={20} /></Campo>
            <Campo rotulo="Complemento"><input value={entrega.complemento} onChange={setE('complemento')} maxLength={100} /></Campo>
            <Campo rotulo="Bairro"><input value={entrega.bairro} onChange={setE('bairro')} maxLength={80} required /></Campo>
            <Campo rotulo="Cidade"><input value={entrega.cidade} onChange={setE('cidade')} maxLength={80} /></Campo>
            <Campo rotulo="Ponto de referência" className="largo">
              <input value={entrega.referencia} onChange={setE('referencia')} maxLength={200} />
            </Campo>
          </div>
        )}
      </fieldset>

      <fieldset className="secao">
        <legend>Pedido</legend>
        <Campo rotulo="Adicionar produto ou cesta">
          <select defaultValue="" onChange={adicionarProduto} disabled={!produtos.dados}>
            <option value="">{produtos.dados ? 'Escolha um produto…' : 'Carregando produtos…'}</option>
            {produtos.dados?.map((p) => <option key={p.id} value={p.id}>{p.nome} — {brl(p.preco)}</option>)}
          </select>
        </Campo>

        {itens.length === 0 && <p className="aviso-estado">Nenhum produto adicionado.</p>}
        <ul className="itens-venda">
          {itens.map((i, n) => (
            <li key={i.produto_id} className="item-venda">
              <b className="item-nome">{i.nome}</b>
              <Campo rotulo="Qtd.">
                <input type="number" min="1" max="999" value={i.quantidade} onChange={(e) => alterarItem(n, 'quantidade', e.target.value)} />
              </Campo>
              <Campo rotulo="Valor unitário (R$)">
                <input inputMode="decimal" value={i.preco_unitario} onChange={(e) => alterarItem(n, 'preco_unitario', e.target.value)} />
              </Campo>
              <span className="item-subtotal">{brl(lerValor(i.preco_unitario) * (Number(i.quantidade) || 0))}</span>
              <button type="button" className="botao botao-claro" onClick={() => removerItem(n)} aria-label={`Remover ${i.nome}`}>Remover</button>
            </li>
          ))}
        </ul>

        <div className="grade-campos">
          <Campo rotulo="Desconto (R$)">
            <input inputMode="decimal" value={desconto} onChange={(e) => setDesconto(e.target.value)} placeholder="0,00" />
          </Campo>
          <Campo rotulo="Taxa de entrega (R$)">
            <input inputMode="decimal" value={taxa} onChange={(e) => setTaxa(e.target.value)} placeholder="0,00" />
          </Campo>
        </div>

        <div className="total-venda" aria-live="polite">
          <span>Valor total</span>
          <strong>{brl(total)}</strong>
        </div>

        <Campo rotulo="Mensagem do cartão" dica="Texto que vai junto com o presente">
          <textarea rows="3" value={cartao} onChange={(e) => setCartao(e.target.value)} maxLength={1000} placeholder="Feliz aniversário, meu amor! Que seu dia seja maravilhoso. ❤️" />
        </Campo>
        <Campo rotulo="Personalização">
          <textarea rows="2" value={personalizacao} onChange={(e) => setPersonalizacao(e.target.value)} maxLength={1000} />
        </Campo>
        <Campo rotulo="Observações">
          <textarea rows="2" value={observacoes} onChange={(e) => setObservacoes(e.target.value)} maxLength={1000} />
        </Campo>
      </fieldset>

      <fieldset className="secao">
        <legend>Pagamento</legend>
        <div className="grade-campos">
          <Campo rotulo="Forma de pagamento">
            <select value={forma} onChange={(e) => setForma(e.target.value)}>
              {Object.entries(rotuloForma).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
            </select>
          </Campo>
          {!editando && (
            <Campo rotulo="Situação">
              <select value={situacao} onChange={(e) => setSituacao(e.target.value)}>
                <option value="pago">Pago</option>
                <option value="parcial">Parcialmente pago</option>
                <option value="pendente">Pendente</option>
              </select>
            </Campo>
          )}
          {!editando && situacao === 'parcial' && (
            <Campo rotulo="Valor já pago (R$)">
              <input inputMode="decimal" value={valorPago} onChange={(e) => setValorPago(e.target.value)} required />
            </Campo>
          )}
        </div>
        {!editando && (
          <div className="total-venda total-falta" aria-live="polite">
            <span>Falta receber</span>
            <strong>{brl(falta)}</strong>
          </div>
        )}
        {editando && <p className="campo-dica">Pagamentos já recebidos ficam na tela do pedido.</p>}
      </fieldset>

      <div className="barra-salvar">
        <button type="button" className="botao botao-claro botao-grande" onClick={() => navegar(-1)}>Cancelar</button>
        <button type="submit" className="botao botao-principal botao-grande" disabled={salvando}>
          {salvando ? 'Salvando…' : editando ? 'Salvar alterações' : 'Registrar venda'}
        </button>
      </div>
    </form>
  );
}
