import { useEffect, useState, type FormEvent } from 'react';
import { excluirMedida, gravarMedida } from '../../dados/medidas';
import { CAMPOS_DO_CORPO, dataBr, escreverNumero, lerValores, maisRecentes, resumoDosValores } from '../../dominio/medidas';
import type { MedidaCorpo } from '../../dominio/tipos';
import { CamposCm } from './CamposCm';

const hoje = () => new Date().toLocaleDateString('sv-SE'); // AAAA-MM-DD no fuso local
const comoTexto = (v: Record<string, number>) =>
  Object.fromEntries(Object.entries(v).map(([c, n]) => [c, escreverNumero(n)]));

export function Corpo({ medidas }: { medidas: MedidaCorpo[] }) {
  const historico = maisRecentes(medidas);
  const [valores, setValores] = useState<Record<string, string>>(() => comoTexto(historico[0]?.valores ?? {}));
  const [data, setData] = useState(hoje);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');

  // Uma restauração de backup troca o histórico com a tela aberta.
  const ultima = historico[0]?.id;
  useEffect(() => {
    setValores(comoTexto(historico[0]?.valores ?? {}));
  }, [ultima]);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setAviso('');
    const lidos = lerValores(valores);
    if (lidos.invalidos.length) {
      const nomes = CAMPOS_DO_CORPO.filter((c) => lidos.invalidos.includes(c.id)).map((c) => c.nome);
      return setErro(`Confira: ${nomes.join(', ')}. Use números em cm, como 42,5.`);
    }
    if (!Object.keys(lidos.valores).length) return setErro('Preencha ao menos uma medida.');
    if (!data) return setErro('Informe a data.');
    setErro('');
    await gravarMedida({ id: crypto.randomUUID(), data, valores: lidos.valores });
    setAviso('Medidas salvas no histórico.');
  }

  return (
    <section aria-label="Corpo">
      <h2>Corpo (cm)</h2>
      <form onSubmit={(e) => void salvar(e)} noValidate>
        <CamposCm campos={CAMPOS_DO_CORPO} valores={valores} mudar={setValores} />
        <label className="campo">
          Data
          <input type="date" value={data} onChange={(e) => setData(e.target.value)} />
        </label>
        {erro && <p role="alert">{erro}</p>}
        {aviso && <p role="status">{aviso}</p>}
        <button type="submit" className="principal">Salvar medidas</button>
      </form>
      {historico.length > 0 && (
        <>
          <h3>Histórico</h3>
          <ul className="itens">
            {historico.map((m) => (
              <li key={m.id}>
                <span><strong>{dataBr(m.data)}</strong>: {resumoDosValores(CAMPOS_DO_CORPO, m.valores)}</span>
                <button type="button" className="perigo" aria-label={`Excluir medidas de ${dataBr(m.data)}`}
                  onClick={() => { if (window.confirm('Excluir este registro?')) void excluirMedida(m.id); }}>
                  Excluir
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
