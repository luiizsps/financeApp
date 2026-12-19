import { useEffect, useState, useSyncExternalStore } from "react";

let versao = 0;
const ouvintes = new Set<() => void>();

/** Avisa as telas abertas de que o banco mudou. */
export function notificarMudanca() {
  versao += 1;
  ouvintes.forEach((ouvinte) => ouvinte());
}

function assinar(ouvinte: () => void) {
  ouvintes.add(ouvinte);
  return () => {
    ouvintes.delete(ouvinte);
  };
}

/** Executa a consulta quando `deps` muda ou quando o banco é alterado. */
export function useConsulta<T>(buscar: () => Promise<T>, deps: unknown[]) {
  const versaoAtual = useSyncExternalStore(assinar, () => versao);
  const [estado, setEstado] = useState<{ dados: T | null; erro: boolean }>({ dados: null, erro: false });

  useEffect(() => {
    let ativo = true;
    buscar()
      .then((dados) => ativo && setEstado({ dados, erro: false }))
      .catch((e) => {
        console.error("Erro ao consultar o banco:", e);
        if (ativo) setEstado({ dados: null, erro: true });
      });
    return () => {
      ativo = false;
    };
  }, [...deps, versaoAtual]);

  return estado;
}
