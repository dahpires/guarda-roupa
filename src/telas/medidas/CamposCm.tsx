import type { Campo } from '../../dominio/medidas';

interface Props {
  campos: Campo[];
  valores: Record<string, string>;
  mudar: (v: Record<string, string>) => void;
}

export function CamposCm({ campos, valores, mudar }: Props) {
  return (
    <div className="campos-cm">
      {campos.map((c) => (
        <label key={c.id} className="campo">
          {c.nome}
          <input inputMode="decimal" value={valores[c.id] ?? ''} onChange={(e) => mudar({ ...valores, [c.id]: e.target.value })} />
        </label>
      ))}
    </div>
  );
}
