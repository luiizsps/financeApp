// Recria os dados de exemplo no banco de DEMONSTRAÇÃO (npm run demo), apagando o que houver nele.
// Com --principal, usa o banco do app de verdade: mantém as suas transações e só recria as de exemplo.
// Também gera, em dados-exemplo/, arquivos para testar a importação.
import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const raiz = join(import.meta.dirname, "..");
const principal = process.argv.includes("--principal");
const { identifier } = JSON.parse(readFileSync(join(raiz, principal ? "src-tauri/tauri.conf.json" : "scripts/demo.conf.json"), "utf8"));
if (!principal && !identifier.endsWith(".demo")) throw new Error("O identificador de demonstração deve terminar em .demo");

const pastaConfig = {
  win32: process.env.APPDATA,
  darwin: join(homedir(), "Library/Application Support"),
}[process.platform] ?? (process.env.XDG_CONFIG_HOME || join(homedir(), ".config"));
const caminhoBanco = join(pastaConfig, identifier, "financeiro.db");
if (!existsSync(caminhoBanco)) {
  console.error(`O banco ainda não existe. Abra o app uma vez com: npm run ${principal ? "tauri dev" : "demo"}`);
  process.exit(1);
}

const MESES = 12;
const AGORA = new Date();

// Gerador com semente fixa: rodar de novo produz dados equivalentes.
let semente = 20261218;
function aleatorio() {
  semente = (semente + 0x6d2b79f5) | 0;
  let t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const entre = (min, max) => min + aleatorio() * (max - min);
const inteiro = (min, max) => Math.floor(entre(min, max + 1));
const sortear = (lista) => lista[inteiro(0, lista.length - 1)];
/** Recebe pares [valor, peso]. */
function comPeso(opcoes) {
  let r = aleatorio() * opcoes.reduce((s, [, p]) => s + p, 0);
  return opcoes.find(([, p]) => (r -= p) < 0)?.[0] ?? opcoes[0][0];
}
const centavos = (v) => Math.round(v * 100) / 100;
const dois = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;

const db = new DatabaseSync(caminhoBanco);
if (!db.prepare("PRAGMA table_info(transacoes)").all().some((c) => c.name === "operador_destino")) {
  console.error(`O banco está em uma versão antiga. Abra o app uma vez com: npm run ${principal ? "tauri dev" : "demo"}`);
  process.exit(1);
}
const buscarTaxa = db.prepare(
  "SELECT taxa_percentual AS taxa FROM taxas_pagamento WHERE forma_pagamento = ? AND parcelas = ? AND grupo_bandeira = ? AND maquina = ?"
);

let sequencia = 0;
function montar(dia, { operador, operador_destino = null, categoria, descricao = null, valor, forma, maquina = null, bandeira = null, parcelas = null }) {
  const grupo = !bandeira ? "geral" : ["visa", "mastercard"].includes(bandeira) ? "visa_master" : "elo_amex";
  if (categoria === "saida") maquina = null;
  const taxa = categoria === "saida" ? 0 : buscarTaxa.get(forma, parcelas ?? 1, grupo, maquina ?? "nenhuma").taxa;
  const momento = new Date(Math.min(new Date(dia).setHours(inteiro(8, 18), inteiro(0, 59), inteiro(0, 59)), AGORA.getTime()));
  const bruto = centavos(valor);
  return {
    uuid: `exemplo-${++sequencia}`, operador, operador_destino, categoria, descricao, valor_transferido: bruto, forma_pagamento: forma,
    maquina, bandeira, parcelas, taxa_percentual: taxa, valor_final: centavos(bruto - (bruto * taxa) / 100), data: iso(dia),
    criado_em: `${iso(momento)} ${dois(momento.getHours())}:${dois(momento.getMinutes())}:${dois(momento.getSeconds())}`,
    atualizado_em: momento.toISOString(),
  };
}

function pagamento(valor) {
  const forma = comPeso([["pix", 40], ["credito", 30], ["debito", 18], ["dinheiro", 12]]);
  if (forma === "pix" || forma === "dinheiro") return { forma };
  const bandeira = comPeso([["visa", 40], ["mastercard", 38], ["elo", 14], ["amex", 5], ["outra", 3]]);
  const maquina = comPeso([["tom", 55], ["sumup", 45]]);
  if (forma === "debito") return { forma, maquina, bandeira };
  const maximo = valor < 150 ? 1 : maquina === "tom" && ["visa", "mastercard"].includes(bandeira) ? 21 : 12;
  return { forma, maquina, bandeira, parcelas: maximo === 1 ? 1 : comPeso([[1, 35], [2, 18], [3, 18], [inteiro(4, 10), 20], [inteiro(4, maximo), 9]]) };
}

const VENDAS = ["Venda balcão", "Encomenda", "Serviço", "Pedido por WhatsApp", "Produto A", "Produto B", "Kit promocional", "Venda para cliente antigo", null, null];
const DESPESAS = ["Material de limpeza", "Combustível", "Almoço", "Embalagens", "Frete", "Reposição de estoque", "Ferramentas", "Papelaria"];
const FIXAS = [
  [5, "Aluguel", () => 1800], [8, "Internet", () => 119.9], [10, "Conta de luz", () => entre(280, 520)],
  [12, "Conta de água", () => entre(90, 160)], [15, "Contador", () => 450], [20, "Fornecedor principal", () => entre(1500, 3200)],
];
const venda = (operador, valor) => ({ operador, categoria: "entrada", descricao: sortear(VENDAS), valor, ...pagamento(valor) });

const transacoes = [];
const inicio = new Date(AGORA.getFullYear(), AGORA.getMonth() - MESES, 1);
for (const dia = new Date(inicio); iso(dia) <= iso(AGORA); dia.setDate(dia.getDate() + 1)) {
  const registrar = (t) => transacoes.push(montar(dia, t));

  for (const [diaDoMes, descricao, valor] of FIXAS) {
    if (dia.getDate() === diaDoMes) registrar({ operador: "ESTABELECIMENTO", categoria: "saida", descricao, valor: valor(), forma: "pix" });
  }
  if (dia.getDay() === 0) continue; // Fechado aos domingos: dias vazios também precisam ser testados.

  const movimento = (dia.getDay() >= 5 ? 1.5 : 1) * (dia.getMonth() === 11 ? 1.5 : 1);
  for (let i = Math.round(inteiro(2, 6) * movimento); i > 0; i--) {
    registrar(venda(comPeso([["NEI", 55], ["ZE", 45]]), aleatorio() < 0.1 ? entre(400, 1800) : entre(15, 260)));
  }
  if (aleatorio() < 0.35) {
    const operador = comPeso([["NEI", 35], ["ZE", 35], ["ESTABELECIMENTO", 30]]);
    const quem = operador === "ESTABELECIMENTO" ? `${sortear(["Augusto", "Gilnei"])} - ` : "";
    registrar({ operador, categoria: "saida", descricao: quem + sortear(DESPESAS).toLowerCase(), valor: entre(12, 220), ...pagamento(0) });
  }
  if (dia.getDay() === 6) registrar({ operador: sortear(["NEI", "ZE"]), categoria: "poupanca", descricao: "Reserva da semana", valor: entre(100, 400), forma: "pix" });
  if (aleatorio() < 0.12) {
    const [operador, operador_destino] = sortear([["NEI", "ESTABELECIMENTO"], ["ZE", "ESTABELECIMENTO"], ["ESTABELECIMENTO", "NEI"], ["ESTABELECIMENTO", "ZE"], ["NEI", "ZE"], ["ZE", "NEI"]]);
    registrar({ operador, operador_destino, categoria: "transferencia", descricao: sortear(["Acerto de caixa", "Repasse", null]), valor: entre(50, 900), forma: sortear(["pix", "pix", "dinheiro"]) });
  }
  if (dia.getDate() === 25) registrar({ operador: sortear(["NEI", "ZE", "ESTABELECIMENTO"]), categoria: "retirada_poupanca", descricao: "Retirada para imprevisto", valor: entre(50, 350), forma: sortear(["pix", "dinheiro"]) });
}

// Casos extremos, todos com a data de hoje para aparecerem no topo da lista.
for (const t of [
  { operador: "NEI", categoria: "entrada", descricao: "Teste: valor mínimo", valor: 0.5, forma: "dinheiro" },
  { operador: "ZE", categoria: "entrada", descricao: "Teste: valor alto em 21x", valor: 25000, forma: "credito", maquina: "tom", bandeira: "visa", parcelas: 21 },
  { operador: "NEI", categoria: "entrada", descricao: "Teste: 12x no Elo pela SumUp", valor: 1200, forma: "credito", maquina: "sumup", bandeira: "elo", parcelas: 12 },
  { operador: "ZE", categoria: "entrada", descricao: "Teste: descrição bem longa para conferir se o texto é cortado corretamente na lista sem empurrar o valor e os botões para fora da tela", valor: 80, forma: "pix" },
  { operador: "ESTABELECIMENTO", categoria: "saida", descricao: "Teste: despesa no crédito, sem taxa", valor: 100, forma: "credito", bandeira: "mastercard", parcelas: 1 },
]) transacoes.push(montar(AGORA, t));

const colunas = Object.keys(transacoes[0]);
const inserir = db.prepare(`INSERT INTO transacoes (${colunas.join(", ")}) VALUES (${colunas.map(() => "?").join(", ")})`);
db.exec("BEGIN");
const quais = principal ? "WHERE uuid LIKE 'exemplo-%'" : "";
db.exec(`DELETE FROM transacoes ${quais}`);
db.exec(`DELETE FROM transacoes_excluidas ${quais}`);
for (const t of transacoes) inserir.run(...colunas.map((c) => t[c]));
db.exec("COMMIT");

// Simula a exportação de um segundo dispositivo: 25 novas, 10 editadas e 5 excluídas.
const diasAtras = (n) => new Date(AGORA.getFullYear(), AGORA.getMonth(), AGORA.getDate() - n);
const limites = [iso(diasAtras(30)), iso(diasAtras(3))];
const recentes = transacoes.filter((t) => t.categoria === "entrada" && t.data >= limites[0] && t.data <= limites[1]);
const agora = AGORA.toISOString();
const editadas = recentes.slice(0, 10).map((t) => ({ ...t, descricao: "Editada no outro dispositivo", atualizado_em: agora }));
const excluidas = recentes.slice(10, 15).map((t) => ({ uuid: t.uuid, excluido_em: agora }));
const novas = Array.from({ length: 25 }, () => ({
  ...montar(diasAtras(inteiro(1, 29)), venda(sortear(["NEI", "ZE"]), entre(20, 300))),
  descricao: "Nova do outro dispositivo",
}));
db.close();

const pasta = join(raiz, "dados-exemplo");
mkdirSync(pasta, { recursive: true });
const arquivo = { formato: "financeapp", versao: 4, periodo: { inicio: limites[0], fim: iso(AGORA) }, transacoes: [...editadas, ...novas], excluidas };
writeFileSync(join(pasta, "outro-dispositivo.json"), JSON.stringify(arquivo));
writeFileSync(join(pasta, "arquivo-invalido.json"), JSON.stringify({ ...arquivo, transacoes: [{ uuid: "x", valor_final: -1 }] }));

console.log(`${transacoes.length} transações de exemplo, de ${iso(inicio)} a ${iso(AGORA)}, em ${caminhoBanco}`);
console.log(`Arquivos para testar a importação em ${pasta}`);
