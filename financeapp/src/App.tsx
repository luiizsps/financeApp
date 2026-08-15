import "./App.css";
import { Routes, Route } from "react-router-dom";
import { NavBar } from "@/components/navBar";
import { Dashboard } from "@/components/dashboard/dashboard";
import { HistoricoTransacoes } from "@/components/historicoTransacoes";

function App() {
  return (
    <div className="min-h-screen bg-white">
      <NavBar />
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/transacoes" element={<HistoricoTransacoes />} />
      </Routes>
    </div>
  );
}

export default App;