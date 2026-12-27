import { useState, type FormEvent } from 'react';
import { Opcoes } from '../../componentes/Opcoes';
import { excluirTamanho, gravarTamanho } from '../../dados/medidas';
import { CATEGORIAS, nomeDe } from '../../dominio/opcoes';
import type { Categoria, TamanhoMarca } from '../../dominio/tipos';

const vazio = { id: '', marca: '', categoria: undefined as Categoria | undefined, tamanho: '', notas: '' };

export function Tamanhos({ tamanhos }: { tamanhos: TamanhoMarca[] }) {
  const [form, setForm] = useState(vazio);
  const [erro, setErro] = useState('');

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const { categoria } = form;
    if (!form.marca.trim() || !form.tamanho.trim() || !categoria) return setErro('Informe marca, categoria e tamanho.');
    const novo: TamanhoMarca = { id: form.id || crypto.randomUUID(), marca: form.marca.trim(), categoria, tamanho: form.tamanho.trim() };
    if (form.notas.trim()) novo.notas = form.notas.trim();
    await gravarTamanho(novo);
    setForm(vazio);
    setErro('');
  }

  return (
    <section aria-label="Tamanho por marca">
      <h2>Tamanho por marca</h2>
      <ul className="itens">
        {tamanhos.map((t) => (
          <li key={t.id}>
            <span>
              <strong>{t.marca}</strong>, {nomeDe(CATEGORIAS, t.categoria)}: {t.tamanho}
              {t.notas && ` (${t.notas})`}
            </span>
            <button type="button" aria-label={`Editar ${t.marca}`} onClick={() => setForm({ ...t, notas: t.notas ?? '' })}>Editar</button>
            <button type="button" className="perigo" aria-label={`Excluir ${t.marca}`}
              onClick={() => { if (window.confirm('Excluir este tamanho?')) { void excluirTamanho(t.id); setForm(vazio); } }}>
              Excluir
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={(e) => void salvar(e)} noValidate>
        <label className="campo">Marca<input value={form.marca} onChange={(e) => setForm({ ...form, marca: e.target.value })} /></label>
        <Opcoes titulo="Categoria" opcoes={CATEGORIAS} marcadas={[form.categoria]} aoTocar={(categoria) => setForm({ ...form, categoria })} />
        <label className="campo">Tamanho<input value={form.tamanho} onChange={(e) => setForm({ ...form, tamanho: e.target.value })} /></label>
        <label className="campo">Observações<input value={form.notas} onChange={(e) => setForm({ ...form, notas: e.target.value })} /></label>
        {erro && <p role="alert">{erro}</p>}
        <div className="acoes">
          <button type="submit" className="principal">{form.id ? 'Salvar alteração' : 'Adicionar tamanho'}</button>
          {form.id && <button type="button" onClick={() => { setForm(vazio); setErro(''); }}>Cancelar</button>}
        </div>
      </form>
    </section>
  );
}
