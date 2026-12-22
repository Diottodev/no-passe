import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowUpRight, ArrowRight, Check } from "lucide-react";
import { Brand } from "@/components/Brand";
import { demoItems } from "@/lib/demoData";

export const Route = createFileRoute("/")({ component: Landing });

const steps = [
  ["Recebido", "Iniciar preparo"],
  ["Em preparo", "Marcar pronto"],
  ["Pronto", "Concluir pedido"],
  ["Concluído", "Simular de novo"],
];

function Landing() {
  const [step, setStep] = useState(0);
  return (
    <main className="sf-cover">
      <header>
        <Brand />
        <nav aria-label="Navegação principal">
          <Link to="/demo/cardapio">Cardápio</Link>
          <Link to="/demo/dashboard">Resumo do turno</Link>
          {!import.meta.env.VITE_DEMO_ONLY && <Link to="/entrar">Entrar</Link>}
          <Link to="/demo/pedidos">
            Abrir painel <ArrowUpRight size={17} />
          </Link>
        </nav>
      </header>
      <div className="sf-poster">
        <div className="sf-copy">
          <p className="sf-kicker">
            <span className="checker" /> Gestão de restaurantes
          </p>
          <h1>
            Do balcão
            <br />à <em>cozinha.</em>
          </h1>
          <p>
            Acompanhe cada pedido do primeiro toque até a entrega. Abra um turno de teste e veja a
            fila, o cardápio e as vendas mudarem juntos.
          </p>
          <Link className="sf-action" to="/demo/pedidos">
            Testar a cozinha <ArrowRight size={21} />
          </Link>
          <small>Sem cadastro · Dados fictícios</small>
        </div>
        <div className="sf-photo">
          <img
            src={demoItems[8].image_url.split("?")[0] + "?w=1200&h=1400&fit=crop&auto=format"}
            fetchPriority="high"
            alt="Hambúrguer com queijo, salada e cebola"
          />
          <section className="sf-sample">
            <div className="ticket-line">
              BALCÃO <b>#1042</b>
            </div>
            <h2 aria-live="polite">{steps[step][0]}</h2>
            <p>
              1× Smash Burger
              <br />
              2× Suco natural
            </p>
            <button onClick={() => setStep((step + 1) % steps.length)}>
              {steps[step][1]} {step === 2 ? <Check size={16} /> : <ArrowRight size={16} />}
            </button>
          </section>
        </div>
      </div>
      <footer>
        <Brand />
        <span>DEMONSTRAÇÃO INTERATIVA</span>
        <a href="https://diottodev.github.io/nrdev/">nrdev ↗</a>
      </footer>
    </main>
  );
}
