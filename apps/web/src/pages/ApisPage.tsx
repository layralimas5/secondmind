import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarDays,
  Server,
  Sparkles,
  Plug,
  RefreshCw,
  CheckCircle2,
} from "lucide-react";
import type { Health } from "@secondmind/shared";
import { PageHeader, SectionCard } from "@/components/ui";
import { apiFetch } from "@/lib/api";
import { env } from "@/lib/env";
import {
  useGoogleStatus,
  useSyncCalendar,
  startGoogleConnect,
} from "@/hooks/useEvents";

type StatusTone = "ok" | "idle" | "soon" | "error";

function StatusPill({ tone, label }: { tone: StatusTone; label: string }) {
  const map: Record<StatusTone, string> = {
    ok: "bg-success/15 text-success",
    idle: "bg-white/5 text-zinc-400",
    soon: "bg-warning/15 text-warning",
    error: "bg-danger/15 text-danger",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${map[tone]}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}

function IntegrationCard({
  icon,
  name,
  description,
  status,
  children,
}: {
  icon: ReactNode;
  name: string;
  description: string;
  status: ReactNode;
  children?: ReactNode;
}) {
  return (
    <SectionCard className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/5 text-accent">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-medium text-zinc-100">{name}</h3>
            {status}
          </div>
          <p className="mt-0.5 text-sm text-zinc-500">{description}</p>
        </div>
      </div>
      {children && <div className="border-t border-white/5 pt-3">{children}</div>}
    </SectionCard>
  );
}

export function ApisPage() {
  const google = useGoogleStatus();
  const sync = useSyncCalendar();
  const connected = google.data?.connected ?? false;

  const health = useQuery({
    queryKey: ["api", "health"],
    queryFn: () => apiFetch<Health>("/health"),
    retry: false,
    refetchInterval: 30_000,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="APIs & Integrações"
        subtitle="Conecte serviços externos à sua segunda mente."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Google Calendar */}
        <IntegrationCard
          icon={<CalendarDays size={20} />}
          name="Google Calendar"
          description="Sincroniza seus eventos com a Agenda."
          status={
            connected ? (
              <StatusPill tone="ok" label="Conectado" />
            ) : (
              <StatusPill tone="idle" label="Desconectado" />
            )
          }
        >
          {connected ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="flex items-center gap-1.5 text-xs text-zinc-500">
                <CheckCircle2 size={13} className="text-success" />
                {google.data?.email ?? "conta Google"}
              </p>
              <button
                className="btn-ghost"
                onClick={() => sync.mutate()}
                disabled={sync.isPending}
              >
                <RefreshCw
                  size={15}
                  className={sync.isPending ? "animate-spin" : ""}
                />
                {sync.isPending ? "Sincronizando..." : "Sincronizar"}
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-zinc-500">
                Requer GOOGLE_CLIENT_ID/SECRET no .env do servidor.
              </p>
              <button
                className="btn-primary"
                onClick={() => void startGoogleConnect()}
              >
                <Plug size={16} /> Conectar
              </button>
            </div>
          )}
        </IntegrationCard>

        {/* API local */}
        <IntegrationCard
          icon={<Server size={20} />}
          name="API local (backend)"
          description="O servidor Node que roda no seu PC."
          status={
            health.isLoading ? (
              <StatusPill tone="idle" label="Verificando" />
            ) : health.data ? (
              <StatusPill tone="ok" label="Online" />
            ) : (
              <StatusPill tone="error" label="Offline" />
            )
          }
        >
          <dl className="grid gap-2 text-xs">
            <div className="flex items-center justify-between">
              <dt className="text-zinc-500">Endpoint</dt>
              <dd className="font-mono text-zinc-300">{env.VITE_API_URL}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-zinc-500">Serviço</dt>
              <dd className="text-zinc-300">
                {health.data?.service ?? "—"}
              </dd>
            </div>
          </dl>
        </IntegrationCard>

        {/* Claude / Anthropic */}
        <IntegrationCard
          icon={<Sparkles size={20} />}
          name="Claude (Anthropic)"
          description="Assistente IA: chat com seus dados e resumo diário."
          status={
            health.data?.features?.assistant ? (
              <StatusPill tone="ok" label="Conectado" />
            ) : (
              <StatusPill tone="idle" label="Desconectado" />
            )
          }
        >
          {health.data?.features?.assistant ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="flex items-center gap-1.5 text-xs text-zinc-500">
                <CheckCircle2 size={13} className="text-success" />
                Assistente ativo · chat em Assistente
              </p>
              <Link
                to="/assistente"
                className="btn-ghost !py-1.5 text-xs"
              >
                Abrir assistente
              </Link>
            </div>
          ) : (
            <p className="text-xs text-zinc-500">
              Requer AI_API_KEY no .env do servidor (Groq, gratuito).
            </p>
          )}
        </IntegrationCard>
      </div>
    </div>
  );
}
