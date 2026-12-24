import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from './api.js';
import { useAuth } from './auth.jsx';
import { useMensagens } from './hooks.js';
import {
  brl, dataBR, dataHoraBR, linkWhatsapp, primeiroNome, rotuloSituacao,
} from './fmt.js';
import { LISTA_STATUS, STATUS_INFO, proximoPasso } from './menu.js';
import Icone from './icones.jsx';

// Avatar com as iniciais do nome e uma cor estável derivada do nome.
export function Avatar({ nome = '', className = '' }) {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  const iniciais = ((partes[0]?.[0] ?? '') + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase() || '?';
  let soma = 0;
  for (const c of nome) soma += c.charCodeAt(0);
  return <span className={`avatar avatar-${soma % 6} ${className}`.trim()} aria-hidden="true">{iniciais}</span>;
}

export function StatusBadge({ status }) {
  const info = STATUS_INFO[status] ?? { rotulo: status, cor: 'amarelo' };
  return (
    <span className={`selo selo-${info.cor}`}>
      <span className="ponto" aria-hidden="true" />
      {info.rotulo}
    </span>
  );
}

export function SeloPagamento({ situacao }) {
  const cor = { pago: 'verde', parcial: 'laranja', pendente: 'vermelho' }[situacao] ?? 'amarelo';
  return <span className={`selo selo-${cor}`}>{rotuloSituacao[situacao] ?? situacao}</span>;
}

// Esqueleto de carregamento: blocos que pulsam no lugar do texto "Carregando…".
export function Carregando({ texto = 'Carregando…' }) {
  return (
    <div className="esqueleto-grupo" role="status" aria-live="polite">
      <span className="so-leitor">{texto}</span>
      <div className="esqueleto esqueleto-titulo" aria-hidden="true" />
      <div className="esqueleto esqueleto-cartao" aria-hidden="true" />
      <div className="esqueleto esqueleto-cartao" aria-hidden="true" />
      <div className="esqueleto esqueleto-cartao" aria-hidden="true" />
    </div>
  );
}

// Avisos rápidos que somem sozinhos ("Pagamento registrado.", "Pedido entregue!").
const ContextoAviso = createContext(() => {});
export const useAviso = () => useContext(ContextoAviso);

export function AvisosProvider({ children }) {
  const [avisos, setAvisos] = useState([]);
  const proximo = useRef(1);
  const avisar = useCallback((texto, { festa = false } = {}) => {
    const id = proximo.current++;
    setAvisos((a) => [...a.slice(-2), { id, texto, festa }]);
    setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), 3800);
  }, []);
  return (
    <ContextoAviso.Provider value={avisar}>
      {children}
      <div className="avisos" role="status" aria-live="polite">
        {avisos.map((a) => (
          <div key={a.id} className={`aviso-rapido ${a.festa ? 'aviso-festa' : ''}`}>
            <Icone nome="coracao" tamanho={20} className="aviso-coracao" />
            {a.texto}
          </div>
        ))}
      </div>
    </ContextoAviso.Provider>
  );
}

export function Erro({ mensagem, aoTentar }) {
  if (!mensagem) return null;
  return (
    <div className="caixa-erro" role="alert">
      <span>{mensagem}</span>
      {aoTentar && <button type="button" className="botao botao-claro" onClick={aoTentar}>Tentar de novo</button>}
    </div>
  );
}

export function Vazio({ children }) {
  return <p className="aviso-estado">{children}</p>;
}

export function Estado({ carregando, dados, erro, aoTentar, vazio, children }) {
  if (erro) return <Erro mensagem={erro} aoTentar={aoTentar} />;
  if (!dados) return carregando ? <Carregando /> : null;
  if (vazio) return <Vazio>{vazio}</Vazio>;
  return children;
}

export function Modal({ titulo, aoFechar, children }) {
  useEffect(() => {
    const tecla = (e) => e.key === 'Escape' && aoFechar();
    document.addEventListener('keydown', tecla);
    document.body.classList.add('sem-rolagem');
    return () => {
      document.removeEventListener('keydown', tecla);
      document.body.classList.remove('sem-rolagem');
    };
  }, [aoFechar]);

  return (
    <div className="modal-fundo" onMouseDown={(e) => e.target === e.currentTarget && aoFechar()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={titulo}>
        <div className="modal-topo">
          <h2>{titulo}</h2>
          <button type="button" className="botao-icone" onClick={aoFechar} aria-label="Fechar"><Icone nome="fechar" /></button>
        </div>
        <div className="modal-corpo">{children}</div>
      </div>
    </div>
  );
}

export function Campo({ rotulo, dica, children, className = '' }) {
  return (
    <label className={`campo ${className}`}>
      <span className="campo-rotulo">{rotulo}</span>
      {children}
      {dica && <span className="campo-dica">{dica}</span>}
    </label>
  );
}

export function TituloPagina({ titulo, children }) {
  return (
    <div className="titulo-pagina">
      <h1>{titulo}</h1>
      {children && <div className="titulo-acoes">{children}</div>}
    </div>
  );
}

export const resumoItens = (itens) => itens.map((i) => (i.quantidade > 1 ? `${i.quantidade}× ${i.nome}` : i.nome)).join(', ');

// Botões de mudar o status do pedido. Só mostra o que o perfil pode fazer.
export function AcoesStatus({ pedido, aoMudar, grande = false }) {
  const { usuario } = useAuth();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const avisar = useAviso();
  const passo = proximoPasso(usuario.perfil, pedido.status);

  async function mudar(status) {
    setOcupado(true);
    setErro('');
    try {
      await api.patch(`/pedidos/${pedido.id}/status`, { status });
      if (status === 'entregue') avisar('Pedido entregue! Mais um cliente feliz.', { festa: true });
      else avisar(`Pedido #${pedido.numero_fmt}: ${STATUS_INFO[status]?.rotulo ?? status}.`);
      aoMudar?.();
    } catch (e) {
      setErro(e.message);
    } finally {
      setOcupado(false);
    }
  }

  function escolher(e) {
    const novo = e.target.value;
    e.target.value = '';
    if (!novo) return;
    if (novo === 'cancelado' && !window.confirm('Cancelar este pedido? Ele deixa de contar nas vendas.')) return;
    mudar(novo);
  }

  return (
    <div className="acoes-status">
      {passo && (
        <button type="button" disabled={ocupado} className={`botao botao-principal ${grande ? 'botao-grande' : ''}`} onClick={() => mudar(passo.para)}>
          {passo.rotulo}
        </button>
      )}
      {usuario.perfil === 'administrador' && (
        <select className="seletor-status" defaultValue="" onChange={escolher} disabled={ocupado} aria-label="Alterar status do pedido">
          <option value="">Alterar status…</option>
          {LISTA_STATUS.filter((s) => s !== pedido.status).map((s) => (
            <option key={s} value={s}>{STATUS_INFO[s].rotulo}</option>
          ))}
        </select>
      )}
      {erro && <p className="texto-erro" role="alert">{erro}</p>}
    </div>
  );
}

export function PedidoCartao({ pedido, aoMudar, comAcoes = false }) {
  const { usuario } = useAuth();
  const mostraValores = pedido.total !== undefined;
  const link = usuario.perfil !== 'entregador' ? `/vendas/${pedido.id}` : null;
  const corpo = (
    <>
      <div className="pedido-topo">
        <Avatar nome={pedido.cliente_nome} />
        <div className="pedido-id">
          <div className="cartao-nome">{pedido.cliente_nome}</div>
          <small className="cartao-numero">Pedido #{pedido.numero_fmt}</small>
        </div>
        <StatusBadge status={pedido.status} />
      </div>
      <div className="cartao-produto">{resumoItens(pedido.itens)}</div>
      <div className="cartao-linha cartao-rodape">
        <span className="chip-data">
          <Icone nome="calendario" tamanho={14} />
          {dataBR(pedido.data_entrega).slice(0, 5)}{pedido.hora_entrega ? ` às ${pedido.hora_entrega}` : ''}
        </span>
        {mostraValores && (
          <span className="cartao-valor">
            {brl(pedido.total)}
            {pedido.situacao_pagamento !== 'pago' && <SeloPagamento situacao={pedido.situacao_pagamento} />}
          </span>
        )}
      </div>
    </>
  );
  return (
    <article className={`cartao cartao-${STATUS_INFO[pedido.status]?.cor ?? 'amarelo'}`}>
      {link ? <Link to={link} className="cartao-link">{corpo}</Link> : <div className="cartao-link">{corpo}</div>}
      {comAcoes && <AcoesStatus pedido={pedido} aoMudar={aoMudar} />}
    </article>
  );
}

function preencher(modelo, pedido) {
  return (modelo ?? '')
    .replaceAll('{nome}', primeiroNome(pedido.cliente_nome))
    .replaceAll('{numero}', pedido.numero_fmt ?? '');
}

export function BotoesWhatsapp({ pedido }) {
  const mensagens = useMensagens();
  if (!mensagens || !pedido.cliente_whatsapp) return null;
  const itens = [
    ['Pedido confirmado', 'msg_confirmado'],
    ['Saiu para entrega', 'msg_saiu'],
    ['Pedido entregue', 'msg_entregue'],
  ];
  return (
    <div className="grupo-botoes">
      {itens.map(([rotulo, chave]) => (
        <a
          key={chave}
          className="botao botao-whats"
          href={linkWhatsapp(pedido.cliente_whatsapp, preencher(mensagens[chave], pedido))}
          target="_blank"
          rel="noopener noreferrer"
        >
          WhatsApp: {rotulo}
        </a>
      ))}
    </div>
  );
}

export function EntregueEm({ pedido }) {
  if (pedido.status !== 'entregue' || !pedido.entregue_em) return null;
  return <p className="texto-ok">Entregue em {dataHoraBR(pedido.entregue_em)}</p>;
}
