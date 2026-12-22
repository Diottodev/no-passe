import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import {
  Bar,
  BarChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { brl } from "@/lib/format";
import { startOfDay, subDays, format } from "date-fns";

export const Route = createFileRoute("/app/relatorios")({ component: Page });

function Page() {
  const { companyId } = useAuth();
  const {
    data: orders = [],
    isError,
    isLoading,
  } = useQuery({
    queryKey: ["rel_orders", companyId],
    enabled: !!companyId,
    queryFn: async () => {
      const since = startOfDay(subDays(new Date(), 29)).toISOString();
      const { data, error } = await supabase
        .from("order")
        .select("total,created_at")
        .eq("company_id", companyId!)
        .eq("status", "entregue")
        .gte("created_at", since);
      if (error) throw error;
      return data ?? [];
    },
  });

  const data = Array.from({ length: 30 }).map((_, i) => {
    const d = subDays(new Date(), 29 - i);
    const key = format(d, "yyyy-MM-dd");
    const list = orders.filter((o) => format(new Date(o.created_at), "yyyy-MM-dd") === key);
    return {
      label: format(d, "dd/MM"),
      orders: list.length,
      revenue: list.reduce((s, o) => s + Number(o.total), 0),
    };
  });
  const hourly = Array.from({ length: 24 }, (_, i) => ({
    hour: i + "h",
    orders: orders.filter((o) => new Date(o.created_at).getHours() === i).length,
  }));
  if (isError || isLoading || !orders.length)
    return (
      <PageHeader
        title="Relatórios"
        description={
          isError
            ? "Não foi possível carregar os pedidos."
            : isLoading
              ? "Carregando pedidos…"
              : "Sem pedidos entregues nos últimos 30 dias."
        }
      />
    );

  return (
    <div className="space-y-6">
      <PageHeader title="Relatórios" description="Pedidos entregues nos últimos 30 dias" />
      <Card className="p-5">
        <h3 className="font-semibold mb-3">Faturamento diário</h3>
        <div className="h-64">
          <ResponsiveContainer>
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="label" />
              <YAxis />
              <Tooltip formatter={(v: number) => brl(v)} />
              <Line
                type="monotone"
                dataKey="revenue"
                stroke="var(--chart-1)"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>
      <Card className="p-5">
        <h3 className="font-semibold mb-3">Pedidos por hora</h3>
        <div className="h-56">
          <ResponsiveContainer>
            <BarChart data={hourly}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="hour" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="orders" fill="var(--chart-3)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}
