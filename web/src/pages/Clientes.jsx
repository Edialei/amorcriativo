import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useDados, useDebounce } from '../hooks.js';
import { brl, dataBR, telefone } from '../fmt.js';
import { Avatar, Campo, Erro, Estado, Modal, TituloPagina } from '../ui.jsx';

export function FormCliente({ inicial, aoSalvar, aoCancelar }) {
  const [c, setC] = useState({
    nome: '', whatsapp: '', endereco: '', endereco_numero: '', complemento: '', bairro: '', cidade: 'Recife', referencia: '', observacoes: '', ...inicial,
  });
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const campo = (k) => ({ value: c[k] ?? '', onChange: (e) => setC((x) => ({ ...x, [k]: e.target.value })) });

  async function enviar(e) {
    e.preventDefault();
    setErro('');
    setOcupado(true);
    try {
      const salvo = inicial?.id ? await api.put(`/clientes/${inicial.id}`, c) : await api.post('/clientes', c);
      aoSalvar(salvo);
    } catch (err) {
      setErro(err.message);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <form onSubmit={enviar}>
      <Erro mensagem={erro} />
      <div className="grade-campos">
        <Campo rotulo="Nome completo" className="largo"><input {...campo('nome')} required maxLength={120} /></Campo>
        <Campo rotulo="WhatsApp" dica="Com DDD, só números">
          <input {...campo('whatsapp')} required inputMode="tel" placeholder="81999999999" />
        </Campo>
        <Campo rotulo="Endereço" className="largo"><input {...campo('endereco')} maxLength={200} /></Campo>
        <Campo rotulo="Número"><input {...campo('endereco_numero')} maxLength={20} /></Campo>
        <Campo rotulo="Complemento"><input {...campo('complemento')} maxLength={100} /></Campo>
        <Campo rotulo="Bairro"><input {...campo('bairro')} maxLength={80} /></Campo>
        <Campo rotulo="Cidade"><input {...campo('cidade')} maxLength={80} /></Campo>
        <Campo rotulo="Ponto de referência" className="largo"><input {...campo('referencia')} maxLength={200} /></Campo>
        <Campo rotulo="Observações" className="largo"><textarea rows="2" {...campo('observacoes')} maxLength={1000} /></Campo>
      </div>
      <div className="barra-salvar">
        <button type="button" className="botao botao-claro" onClick={aoCancelar}>Cancelar</button>
        <button type="submit" className="botao botao-principal" disabled={ocupado}>{ocupado ? 'Salvando…' : 'Salvar cliente'}</button>
      </div>
    </form>
  );
}

export default function Clientes() {
  const [busca, setBusca] = useState('');
  const termo = useDebounce(busca.trim());
  const [novo, setNovo] = useState(false);
  const { dados, erro, carregando, recarregar } = useDados(() => api.get('/clientes', { q: termo }), [termo]);

  return (
    <>
      <TituloPagina titulo="Clientes">
        <button type="button" className="botao botao-principal botao-grande" onClick={() => setNovo(true)}>+ Novo cliente</button>
      </TituloPagina>
      <div className="filtros">
        <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome, WhatsApp ou bairro" aria-label="Buscar clientes" />
      </div>

      <Estado dados={dados} erro={erro} carregando={carregando} aoTentar={recarregar} vazio={dados?.length === 0 && 'Nenhum cliente encontrado.'}>
        <div className="grade-cartoes">
          {dados?.map((c) => (
            <Link key={c.id} to={`/clientes/${c.id}`} className="cartao cartao-link cartao-cliente">
              <div className="pedido-topo">
                <Avatar nome={c.nome} />
                <div className="pedido-id">
                  <strong className="cartao-nome">{c.nome}</strong>
                  <small>{telefone(c.whatsapp)}{c.bairro ? ` · ${c.bairro}` : ''}</small>
                </div>
              </div>
              <div className="cliente-numeros">
                <span className="chip-data">{c.total_pedidos} pedido(s)</span>
                <span className="chip-data chip-valor">{brl(c.total_comprado)}</span>
                {c.ultimo_pedido && <small>último em {dataBR(c.ultimo_pedido)}</small>}
              </div>
            </Link>
          ))}
        </div>
      </Estado>

      {novo && (
        <Modal titulo="Novo cliente" aoFechar={() => setNovo(false)}>
          <FormCliente aoCancelar={() => setNovo(false)} aoSalvar={() => { setNovo(false); recarregar(); }} />
        </Modal>
      )}
    </>
  );
}
