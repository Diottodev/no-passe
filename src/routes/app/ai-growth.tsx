import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { subDays } from "date-fns";

export const Route = createFileRoute("/app/ai-growth")({ component: Page });
function Page() {
  const { companyId } = useAuth();
  const {
    data = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["returning_customers", companyId],
    enabled: !!companyId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("customer")
        .select("id,name,last_order_at,total_orders")
        .eq("company_id", companyId!)
        .lt("last_order_at", subDays(new Date(), 30).toISOString())
        .order("last_order_at");
      if (error) throw error;
      return data;
    },
  });
  return (
    <div className="space-y-6">
      <PageHeader
        title="Reativação"
        description="Clientes que fizeram o último pedido há mais de 30 dias"
      />
      <Card className="p-5 divide-y">
        {data.map((c) => (
          <div className="py-3 flex justify-between gap-4" key={c.id}>
            <span>
              {c.name} · {c.total_orders} pedido(s)
            </span>
            <time>{c.last_order_at && new Date(c.last_order_at).toLocaleDateString("pt-BR")}</time>
          </div>
        ))}
        {!data.length && (
          <p>
            {isLoading
              ? "Consultando histórico…"
              : isError
                ? "Não foi possível consultar o histórico."
                : "Nenhum cliente nesse período."}
          </p>
        )}
      </Card>
    </div>
  );
}
