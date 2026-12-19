import { NavLink } from "react-router-dom";
import { ArrowLeftRight, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";

const linkBase = "text-sm font-medium px-3 py-1.5 rounded-md transition-colors";
const linkAtivo = "bg-neutral-100 text-neutral-900";
const linkInativo = "text-neutral-500 hover:text-neutral-900";

const LINKS = [
  { para: "/", rotulo: "Dia" },
  { para: "/mensal", rotulo: "Mês" },
  { para: "/transacoes", rotulo: "Transações" },
];

export function NavBar({ onSincronizar }: { onSincronizar: () => void }) {
  return (
    <header className="sticky top-0 z-20 border-b border-neutral-200 bg-white">
      <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2 font-medium text-neutral-900">
          <Wallet className="h-5 w-5" />
          FinanceApp
        </div>
        <nav className="flex items-center gap-1">
          {LINKS.map(({ para, rotulo }) => (
            <NavLink key={para} to={para} end className={({ isActive }) => `${linkBase} ${isActive ? linkAtivo : linkInativo}`}>
              {rotulo}
            </NavLink>
          ))}
          <Button variant="outline" className="ml-3" onClick={onSincronizar}>
            <ArrowLeftRight /> Importar / Exportar
          </Button>
        </nav>
      </div>
    </header>
  );
}