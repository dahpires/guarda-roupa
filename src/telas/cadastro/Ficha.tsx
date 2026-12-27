import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { EntradaFoto } from '../../componentes/EntradaFoto';
import { FotoPeca } from '../../componentes/FotoPeca';
import { Opcoes } from '../../componentes/Opcoes';
import { banco } from '../../dados/banco';
import { gravarSugestao, pedirSugestao } from '../../dados/ia';
import { mesmoLote } from '../../dados/lote';
import { excluirPeca, juntarComoVerso, removerVerso, salvarPeca, trocarFoto } from '../../dados/pecas';
import { aplicarSugestao } from '../../dominio/ia';
import { CATEGORIAS, CLIMAS, CORES, ESTAMPAS, FORMALIDADES, MANGAS, TEM_MANGA } from '../../dominio/opcoes';
import { alternarClima, alternarSecundaria, aplicarCategoria, definirCorPrincipal, faltaParaAtivar } from '../../dominio/peca';
import type { Peca } from '../../dominio/tipos';
import { ErroGemini } from '../../gemini/erros';

/** Ficha de cadastro e de edição. Rascunhos são gravados a cada toque. */
export function Ficha({ id }: { id: string }) {
  const atual = useLiveQuery(async () => (await banco.pecas.get(id)) ?? null, [id]);
  const rascunhos = useLiveQuery(() => banco.pecas.where('status').equals('rascunho').count());
  const anterior = useLiveQuery(async () => {
    const peca = await banco.pecas.get(id);
    return peca ? await banco.pecas.where('criadaEm').below(peca.criadaEm).last() : undefined;
  }, [id]);
  const [form, setForm] = useState<Peca>();
  const [erro, setErro] = useState('');
  const [ia, setIa] = useState<{ rodando?: boolean; aviso?: string; erro?: ErroGemini | Error }>({});
  const controle = useRef<AbortController>(null);
  useEffect(() => () => controle.current?.abort(), []);

  useEffect(() => {
    if (atual && !form) setForm(atual);
  }, [atual, form]);

  if (atual === null) return <p>Peça não encontrada. <a href="#/">Voltar ao catálogo</a></p>;
  if (!atual || !form) return null;

  const rascunho = atual.status === 'rascunho';
  const fila = rascunho && (rascunhos ?? 0) > 1;
  const podeSerVerso = rascunho && !atual.fotoVersoId && anterior && !anterior.fotoVersoId && mesmoLote(id, anterior.id);

  function mudar(nova: Peca, campo: keyof Peca) {
    const camposEditados = [...new Set([...nova.camposEditados, campo])];
    const final = { ...nova, camposEditados };
    setForm(final);
    setErro('');
    if (rascunho) void salvarPeca(final, true);
  }

  function texto(campo: 'marca' | 'tamanho' | 'notas', valor: string) {
    const nova = { ...form!, [campo]: valor };
    if (!valor) delete nova[campo];
    mudar(nova, campo);
  }

  function seguir() {
    window.location.replace(fila ? '#/completar' : `#/peca/${id}`);
  }

  async function salvar() {
    const falta = faltaParaAtivar(form!);
    if (falta.length) return setErro(`Falta preencher: ${falta.join(', ')}.`);
    await salvarPeca(rascunho ? { ...form!, status: 'ativa' } : { ...form!, status: atual!.status });
    seguir();
  }

  /** Leva a cor sugerida pela foto nova para a ficha aberta, sem perder o que foi tocado. */
  async function trocarFrente(arquivo: File) {
    const gravada = await trocarFoto(id, 'fotoFrenteId', arquivo);
    if (!gravada) return;
    setForm((f) => {
      if (!f || f.camposEditados.includes('corPrincipal') || !rascunho) return f;
      return { ...f, corPrincipal: gravada.corPrincipal, coresSecundarias: gravada.coresSecundarias };
    });
  }

  async function preencher() {
    const atualControle = new AbortController();
    controle.current = atualControle;
    setIa({ rodando: true });
    try {
      const sugestao = await pedirSugestao(id, atualControle.signal);
      atualControle.signal.throwIfAborted();
      // Aplica sobre o que está na tela agora, inclusive o que foi tocado durante a espera.
      setForm((f) => f && aplicarSugestao(f, sugestao));
      if (rascunho) await gravarSugestao(id, sugestao);
      setErro('');
      setIa({ aviso: 'Preenchido com IA. Confira antes de salvar.' });
    } catch (e) {
      setIa(atualControle.signal.aborted ? {} : { erro: e instanceof ErroGemini ? e : new Error('Não foi possível preencher.') });
    }
  }

  async function trocarVerso(arquivo: File) {
    await trocarFoto(id, 'fotoVersoId', arquivo);
  }

  async function virarVerso() {
    await juntarComoVerso(id, anterior!.id);
    window.location.replace('#/completar');
  }

  async function excluir() {
    if (!window.confirm('Excluir de vez este rascunho e suas fotos?')) return;
    await excluirPeca(id);
    window.location.replace('#/completar');
  }

  return (
    <>
      <a className="voltar" href={rascunho ? '#/' : `#/peca/${id}`}>‹ {rascunho ? 'Catálogo' : 'Voltar sem salvar'}</a>
      <h1>{rascunho ? 'Completar peça' : 'Editar peça'}</h1>

      <div className="fotos">
        <figure>
          <FotoPeca id={atual.fotoFrenteId} alt="Frente" />
          <figcaption>Frente</figcaption>
        </figure>
        {atual.fotoVersoId && (
          <figure>
            <FotoPeca id={atual.fotoVersoId} alt="Verso" />
            <figcaption>Verso</figcaption>
          </figure>
        )}
      </div>
      <div className="acoes">
        <EntradaFoto camera rotulo="Frente: tirar foto" aoEscolher={([f]) => trocarFrente(f!)} />
        <EntradaFoto rotulo="Frente: galeria" aoEscolher={([f]) => trocarFrente(f!)} />
      </div>
      <div className="acoes">
        <EntradaFoto camera rotulo="Verso: tirar foto" aoEscolher={([f]) => trocarVerso(f!)} />
        <EntradaFoto rotulo="Verso: galeria" aoEscolher={([f]) => trocarVerso(f!)} />
        {atual.fotoVersoId && <button type="button" onClick={() => void removerVerso(id)}>Remover verso</button>}
        {podeSerVerso && (
          <button type="button" className="com-foto" onClick={() => void virarVerso()}>
            <FotoPeca id={anterior.fotoFrenteId} alt="Peça anterior" />
            É o verso da anterior
          </button>
        )}
      </div>

      <div className="acoes">
        <button type="button" disabled={ia.rodando} onClick={() => void preencher()}>
          {ia.rodando ? 'Analisando as fotos…' : 'Preencher com IA'}
        </button>
        {ia.rodando && <button type="button" onClick={() => controle.current?.abort()}>Cancelar</button>}
      </div>
      {ia.aviso && <p role="status">{ia.aviso}</p>}
      {ia.erro && (
        <p role="alert">
          {ia.erro.message} {ia.erro instanceof ErroGemini && ['sem-chave', 'chave', 'modelo'].includes(ia.erro.tipo) && <a href="#/ajustes">Abrir Ajustes</a>}
        </p>
      )}

      <Opcoes titulo="Categoria" opcoes={CATEGORIAS} marcadas={[form.categoria]} aoTocar={(c) => mudar(aplicarCategoria(form, c), 'categoria')} />
      <Opcoes titulo="Cor principal" opcoes={CORES} marcadas={[form.corPrincipal]} aoTocar={(c) => mudar(definirCorPrincipal(form, c), 'corPrincipal')} />
      {rascunho && form.corPrincipal && !form.camposEditados.includes('corPrincipal') && (
        <p className="dica">Cor sugerida pela foto. Confira antes de salvar.</p>
      )}
      <Opcoes titulo="Cores secundárias (até 3)" opcoes={CORES.filter((c) => c.id !== form.corPrincipal)} marcadas={form.coresSecundarias}
        aoTocar={(c) => mudar({ ...form, coresSecundarias: alternarSecundaria(form.coresSecundarias, c, form.corPrincipal) }, 'coresSecundarias')} />
      <Opcoes titulo="Estampa" opcoes={ESTAMPAS} marcadas={[form.estampa]} aoTocar={(e) => mudar({ ...form, estampa: e }, 'estampa')} />
      <Opcoes titulo="Clima" opcoes={CLIMAS} marcadas={form.climas} aoTocar={(c) => mudar({ ...form, climas: alternarClima(form.climas, c) }, 'climas')} />
      <Opcoes titulo="Formalidade" opcoes={FORMALIDADES} marcadas={[form.formalidade]} aoTocar={(v) => mudar({ ...form, formalidade: v }, 'formalidade')} />
      {form.categoria && TEM_MANGA.includes(form.categoria) && (
        <Opcoes titulo="Manga" opcoes={MANGAS} marcadas={[form.manga]}
          aoTocar={(m) => {
            const nova: Peca = { ...form, manga: m };
            if (form.manga === m) delete nova.manga;
            mudar(nova, 'manga');
          }} />
      )}
      <label className="campo">Marca<input value={form.marca ?? ''} onChange={(e) => texto('marca', e.target.value)} /></label>
      <label className="campo">Tamanho<input value={form.tamanho ?? ''} onChange={(e) => texto('tamanho', e.target.value)} /></label>
      <label className="campo">Notas<textarea rows={3} value={form.notas ?? ''} onChange={(e) => texto('notas', e.target.value)} /></label>

      {erro && <p role="alert">{erro}</p>}
      <div className="acoes">
        <button type="button" className="principal" onClick={() => void salvar()}>{fila ? 'Salvar e próxima' : 'Salvar'}</button>
        {rascunho && <button type="button" className="perigo" onClick={() => void excluir()}>Excluir rascunho</button>}
      </div>
    </>
  );
}
