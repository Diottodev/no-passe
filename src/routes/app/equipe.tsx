import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { PageHeader, KpiCard } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

const ROLE_LABEL: Record<string, string> = {
  admin: "Admin",
  garcom: "Garçom",
  cozinha: "Cozinha",
  caixa: "Caixa",
  entregador: "Entregador",
};

export const Route = createFileRoute("/app/equipe")({ component: Page });

type Member = {
  id: string;
  nome: string | null;
  email: string;
  role: string;
  ativo: boolean;
  ultimo_login: string | null;
};

function Page() {
  const { companyId } = useAuth();
  const {
    data = [],
    isLoading,
    isError,
  } = useQuery<Member[]>({
    queryKey: ["company_user", companyId],
    enabled: !!companyId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("company_user")
        .select("*")
        .eq("company_id", companyId!);
      if (error) throw error;
      return data;
    },
  });

  const ativos = data.filter((m) => m.ativo).length;
  const porRole = (r: string) => data.filter((m) => m.role === r).length;

  return (
    <div className="space-y-6">
      <PageHeader title="Equipe" description={`${data.length} membros · ${ativos} ativos`} />

      <div className="grid gap-3 grid-cols-2 md:grid-cols-5">
        <KpiCard label="Total" value={data.length} />
        <KpiCard label="Admins" value={porRole("admin")} />
        <KpiCard label="Garçons" value={porRole("garcom")} />
        <KpiCard label="Cozinha" value={porRole("cozinha")} />
        <KpiCard label="Caixa" value={porRole("caixa")} />
      </div>

      <Card className="p-0 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="p-3">Nome</th>
              <th className="p-3">E-mail</th>
              <th className="p-3">Cargo</th>
              <th className="p-3">Último acesso</th>
              <th className="p-3">Ativo</th>
            </tr>
          </thead>
          <tbody>
            {data.map((m) => (
              <tr key={m.id} className="border-t">
                <td className="p-3 font-medium">{m.nome ?? "—"}</td>
                <td className="p-3 text-muted-foreground">{m.email}</td>
                <td className="p-3">
                  <Badge variant="outline">{ROLE_LABEL[m.role] ?? m.role}</Badge>
                </td>
                <td className="p-3 text-muted-foreground">
                  {m.ultimo_login
                    ? formatDistanceToNow(new Date(m.ultimo_login), {
                        addSuffix: true,
                        locale: ptBR,
                      })
                    : "—"}
                </td>
                <td className="p-3">{m.ativo ? "Sim" : "Não"}</td>
              </tr>
            ))}
            {data.length === 0 && (
              <tr>
                <td colSpan={5} className="p-6 text-center text-muted-foreground">
                  {isLoading
                    ? "Carregando equipe…"
                    : isError
                      ? "Não foi possível consultar a equipe."
                      : "Nenhum membro encontrado."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
