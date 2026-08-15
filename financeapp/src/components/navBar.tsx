import { NavLink } from "react-router-dom";
import { Wallet } from "lucide-react";

const linkBase = "text-sm font-medium px-3 py-1.5 rounded-md transition-colors";
const linkAtivo = "bg-neutral-100 text-neutral-900";
const linkInativo = "text-neutral-500 hover:text-neutral-900";

export function NavBar() {
  return (
    <header className="border-b border-neutral-200 bg-white">
      <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2 font-medium text-neutral-900">
          <Wallet className="h-5 w-5" />
          FinanceApp
        </div>
        <nav className="flex items-center gap-1">
          <NavLink to="/" end className={({ isActive }) => `${linkBase} ${isActive ? linkAtivo : linkInativo}`}>
            Início
          </NavLink>
          <NavLink to="/transacoes" className={({ isActive }) => `${linkBase} ${isActive ? linkAtivo : linkInativo}`}>
            Transações
          </NavLink>
        </nav>
      </div>
    </header>
  );
}