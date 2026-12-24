import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useDados } from '../hooks.js';
import { brl, lerValor, valorParaCampo } from '../fmt.js';
import { Campo, Erro, Estado, Modal, TituloPagina } from '../ui.jsx';
import Icone from '../icones.jsx';

// Reduz a foto no celular antes de enviar: as fotos ficam no banco e o espaço do plano gratuito é pequeno
async function reduzirFoto(arquivo, lado = 1000) {
  try {
    const imagem = await createImageBitmap(arquivo);
    const escala = Math.min(1, lado / Math.max(imagem.width, imagem.height));
    const tela = document.createElement('canvas');
    tela.width = Math.round(imagem.width * escala);
    tela.height = Math.round(imagem.height * escala);
    tela.getContext('2d').drawImage(imagem, 0, 0, tela.width, tela.height);
    const blob = await new Promise((resolver) => tela.toBlob(resolver, 'image/jpeg', 0.85));
    return blob ? new File([blob], 'foto.jpg', { type: 'image/jpeg' }) : arquivo;
  } catch {
    return arquivo;
  }
}

function FormProduto({ inicial, categorias, aoSalvar, aoCancelar }) {
  const [p, setP] = useState({
    nome: '', descricao: '', preco: valorParaCampo(inicial?.preco), categoria_id: '', disponivel: true, ...inicial,
  });
  const [preco, setPreco] = useState(valorParaCampo(inicial?.preco));
  const [foto, setFoto] = useState(null);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setErro('');
    setOcupado(true);
    try {
      const corpo = {
        nome: p.nome, descricao: p.descricao, preco: lerValor(preco),
        categoria_id: p.categoria_id || null, disponivel: p.disponivel,
      };
      let salvo = inicial?.id ? await api.put(`/produtos/${inicial.id}`, corpo) : await api.post('/produtos', corpo);
      if (foto) {
        const formulario = new FormData();
        formulario.append('foto', await reduzirFoto(foto));
        salvo = await api.enviarArquivo(`/produtos/${salvo.id}/foto`, formulario);
      }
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
        <Campo rotulo="Nome" className="largo"><input value={p.nome} onChange={(e) => setP({ ...p, nome: e.target.value })} required maxLength={120} /></Campo>
        <Campo rotulo="Preço (R$)"><input inputMode="decimal" value={preco} onChange={(e) => setPreco(e.target.value)} required /></Campo>
        <Campo rotulo="Categoria">
          <select value={p.categoria_id ?? ''} onChange={(e) => setP({ ...p, categoria_id: e.target.value })}>
            <option value="">Sem categoria</option>
            {categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Descrição" className="largo"><textarea rows="3" value={p.descricao} onChange={(e) => setP({ ...p, descricao: e.target.value })} maxLength={1000} /></Campo>
        <Campo rotulo="Foto (JPG, PNG ou WebP)" className="largo">
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFoto(e.target.files[0] ?? null)} />
        </Campo>
      </div>
      <label className="filtro-marcar">
        <input type="checkbox" checked={p.disponivel} onChange={(e) => setP({ ...p, disponivel: e.target.checked })} />
        Disponível para venda
      </label>
      <div className="barra-salvar">
        <button type="button" className="botao botao-claro" onClick={aoCancelar}>Cancelar</button>
        <button type="submit" className="botao botao-principal" disabled={ocupado}>{ocupado ? 'Salvando…' : 'Salvar produto'}</button>
      </div>
    </form>
  );
}

export default function Produtos() {
  const { usuario } = useAuth();
  const admin = usuario.perfil === 'administrador';
  const { dados, erro, carregando, recarregar } = useDados(() => api.get('/produtos'));
  const categorias = useDados(() => api.get('/categorias'));
  const [editando, setEditando] = useState(null); // null, 'novo' ou produto

  async function alternar(p) {
    await api.put(`/produtos/${p.id}`, { ...p, disponivel: !p.disponivel });
    recarregar();
  }

  async function excluir(p) {
    if (!window.confirm(`Excluir "${p.nome}"? Pedidos antigos continuam com o nome e o preço da venda.`)) return;
    await api.del(`/produtos/${p.id}`);
    recarregar();
  }

  return (
    <>
      <TituloPagina titulo="Produtos">
        {admin && <button type="button" className="botao botao-principal botao-grande" onClick={() => setEditando('novo')}>+ Novo produto</button>}
      </TituloPagina>
      <Estado dados={dados} erro={erro} carregando={carregando} aoTentar={recarregar} vazio={dados?.length === 0 && 'Nenhum produto cadastrado.'}>
        <div className="grade-produtos">
          {dados?.map((p) => (
            <article key={p.id} className={`produto ${p.disponivel ? '' : 'produto-indisponivel'}`}>
              <div className="produto-foto">
                {p.foto ? <img src={`/uploads/${p.foto}`} alt={p.nome} loading="lazy" /> : <Icone nome="produtos" tamanho={44} />}
              </div>
              <div className="produto-info">
                <strong>{p.nome}</strong>
                {p.categoria_nome && <small>{p.categoria_nome}</small>}
                {p.descricao && <p>{p.descricao}</p>}
                <div className="produto-rodape">
                  <b>{brl(p.preco)}</b>
                  <span className={`selo ${p.disponivel ? 'selo-verde' : 'selo-vermelho'}`}>{p.disponivel ? 'Disponível' : 'Indisponível'}</span>
                </div>
                {admin && (
                  <div className="grupo-botoes">
                    <button type="button" className="botao botao-claro" onClick={() => setEditando(p)}>Editar</button>
                    <button type="button" className="botao botao-claro" onClick={() => alternar(p)}>{p.disponivel ? 'Tornar indisponível' : 'Tornar disponível'}</button>
                    <button type="button" className="botao-texto" onClick={() => excluir(p)}>Excluir</button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      </Estado>

      {editando && (
        <Modal titulo={editando === 'novo' ? 'Novo produto' : 'Editar produto'} aoFechar={() => setEditando(null)}>
          <FormProduto
            inicial={editando === 'novo' ? null : editando}
            categorias={categorias.dados ?? []}
            aoCancelar={() => setEditando(null)}
            aoSalvar={() => { setEditando(null); recarregar(); }}
          />
        </Modal>
      )}
    </>
  );
}
