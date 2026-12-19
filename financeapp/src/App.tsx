import "./App.css";
import { useState } from "react";
import { Routes, Route } from "react-router-dom";
import { NavBar } from "@/components/navBar";
import { DashboardDiario } from "@/components/dashboard/dashboardDiario";
import { DashboardMensal } from "@/components/dashboard/dashboardMensal";
import { HistoricoTransacoes } from "@/components/historicoTransacoes";
import { SincronizacaoDialog } from "@/components/sincronizacaoDialog";
import { Periodo } from "@/lib/datas";
import { periodoPadrao } from "@/lib/sincronizacao";

function App() {
  const [sincronizacaoAberta, setSincronizacaoAberta] = useState(false);
  const [periodo, setPeriodo] = useState<Periodo>(periodoPadrao);

  function abrirSincronizacao(inicial: Periodo) {
    setPeriodo(inicial);
    setSincronizacaoAberta(true);
  }

  return (
    <div className="min-h-screen bg-neutral-50">
      <NavBar onSincronizar={() => abrirSincronizacao(periodoPadrao())} />
      <Routes>
        <Route path="/" element={<DashboardDiario onExportar={abrirSincronizacao} />} />
        <Route path="/mensal" element={<DashboardMensal onExportar={abrirSincronizacao} />} />
        <Route path="/transacoes" element={<HistoricoTransacoes />} />
      </Routes>
      <SincronizacaoDialog
        open={sincronizacaoAberta}
        onOpenChange={setSincronizacaoAberta}
        periodo={periodo}
        onPeriodoChange={setPeriodo}
      />
    </div>
  );
}

export default App;
