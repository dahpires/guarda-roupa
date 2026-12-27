import { useState, type FormEvent } from 'react';
import { Opcoes } from '../../componentes/Opcoes';
import { excluirReferencia, gravarReferencia } from '../../dados/medidas';
import { escreverNumero, lerValores, resumoDosValores, TIPOS_DE_REFERENCIA } from '../../dominio/medidas';
import type { PecaReferencia } from '../../dominio/tipos';
import { CamposCm } from './CamposCm';

const vazio = { id: '', nome: '', tipo: 'cima' as PecaReferencia['tipo'], valores: {} as Record<string, string>, notas: '' };

export function Referencias({ referencias }: { referencias: PecaReferencia[] }) {
  const [form, setForm] = useState(vazio);
  const [erro, setErro] = useState('');
  const campos = TIPOS_DE_REFERENCIA.find((t) => t.id === form.tipo)!.campos;

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const lidos = lerValores(Object.fromEntries(campos.map((c) => [c.id, form.valores[c.id] ?? ''])));
    if (!form.nome.trim()) return setErro('Dê um nome à peça.');
    if (lidos.invalidos.length) return setErro('Use números em cm, como 42,5.');
    if (!Object.keys(lidos.valores).length) return setErro('Preencha ao menos uma medida.');
    const nova: PecaReferencia = { id: form.id || crypto.randomUUID(), nome: form.nome.trim(), tipo: form.tipo, valores: lidos.valores };
    if (form.notas.trim()) nova.notas = form.notas.trim();
    await gravarReferencia(nova);
    setForm(vazio);
    setErro('');
  }

  return (
    <section aria-label="Peças de referência">
      <h2>Peças de referência (cm)</h2>
      <p>Meça uma roupa que veste bem, para comparar na hora de comprar.</p>
      <ul className="itens">
        {referencias.map((r) => (
          <li key={r.id}>
            <span>
              <strong>{r.nome}</strong>: {resumoDosValores(TIPOS_DE_REFERENCIA.find((t) => t.id === r.tipo)!.campos, r.valores)}
              {r.notas && ` (${r.notas})`}
            </span>
            <button type="button" aria-label={`Editar ${r.nome}`} onClick={() => setForm({
              id: r.id, nome: r.nome, tipo: r.tipo, notas: r.notas ?? '',
              valores: Object.fromEntries(Object.entries(r.valores).map(([c, n]) => [c, escreverNumero(n)])),
            })}>Editar</button>
            <button type="button" className="perigo" aria-label={`Excluir ${r.nome}`}
              onClick={() => { if (window.confirm('Excluir esta peça de referência?')) { void excluirReferencia(r.id); setForm(vazio); } }}>
              Excluir
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={(e) => void salvar(e)} noValidate>
        <label className="campo">Nome da peça<input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} /></label>
        <Opcoes titulo="Tipo" opcoes={TIPOS_DE_REFERENCIA} marcadas={[form.tipo]} aoTocar={(tipo) => setForm({ ...form, tipo, valores: {} })} />
        <CamposCm campos={campos} valores={form.valores} mudar={(valores) => setForm({ ...form, valores })} />
        <label className="campo">Observações<input value={form.notas} onChange={(e) => setForm({ ...form, notas: e.target.value })} /></label>
        {erro && <p role="alert">{erro}</p>}
        <div className="acoes">
          <button type="submit" className="principal">{form.id ? 'Salvar alteração' : 'Adicionar referência'}</button>
          {form.id && <button type="button" onClick={() => { setForm(vazio); setErro(''); }}>Cancelar</button>}
        </div>
      </form>
    </section>
  );
}
