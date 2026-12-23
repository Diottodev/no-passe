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
  const demo = import.meta.env.VITE_DEMO_ONLY;
  const portfolio = import.meta.env.VITE_PORTFOLIO_URL || "https://diottodev.github.io/nrdev/";
  const [step, setStep] = useState(0);
  return (
    <main className="sf-cover">
      <header>
        <Brand />
        <nav aria-label="Navegação principal">
          <Link to="/demo/cardapio">{demo ? "Cardápio" : "Ver cardápio"}</Link>
          <Link to="/demo/dashboard">{demo ? "Resumo do turno" : "Simular um turno"}</Link>
          <Link to={demo ? "/demo/pedidos" : "/entrar"}>
            {demo ? "Abrir painel" : "Entrar"} <ArrowUpRight size={17} />
          </Link>
        </nav>
      </header>
      <div className="sf-poster">
        <div className="sf-copy">
          <p className="sf-kicker">
            <span className="checker" /> Cardápio e pedidos
          </p>
          <h1>
            Do balcão
            <br />à <em>cozinha.</em>
          </h1>
          <p>
            {demo
              ? "Abra um turno de teste e veja como a fila, o cardápio e as vendas mudam a cada pedido."
              : "O cliente pede pelo link do cardápio. A cozinha recebe a comanda com os itens e adicionais, e o cliente acompanha o preparo pelo celular."}
          </p>
          <Link className="sf-action" to={demo ? "/demo/pedidos" : "/entrar"}>
            {demo ? "Testar a cozinha" : "Acessar meu restaurante"} <ArrowRight size={21} />
          </Link>
          <small>
            {demo ? (
              "Sem cadastro · Dados fictícios"
            ) : (
              <Link to="/demo/pedidos">Testar a fila sem criar conta ↗</Link>
            )}
          </small>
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
        <span>{demo ? "DEMONSTRAÇÃO INTERATIVA" : "CARDÁPIO E PEDIDOS"}</span>
        <a href={portfolio + "#trabalhos"}>Nicolas Renz ↗</a>
      </footer>
    </main>
  );
}
