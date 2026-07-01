import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CalendarDays, MapPin, RefreshCw, Plug, CheckCircle2 } from "lucide-react";
import { PageHeader, SectionCard, Spinner, EmptyState } from "@/components/ui";
import {
  useUpcomingEvents,
  useGoogleStatus,
  useSyncCalendar,
  startGoogleConnect,
} from "@/hooks/useEvents";
import { formatDayLabel, formatTime } from "@/lib/format";

export function AgendaPage() {
  const [params, setParams] = useSearchParams();
  const status = useGoogleStatus();
  const events = useUpcomingEvents(30);
  const sync = useSyncCalendar();
  const [connecting, setConnecting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Mensagens vindas do redirect do OAuth
  useEffect(() => {
    if (params.get("google_connected")) {
      setNotice("Google Calendar conectado! Sincronizando...");
      sync.mutate();
      params.delete("google_connected");
      setParams(params, { replace: true });
    } else if (params.get("google_error")) {
      setNotice(`Falha ao conectar: ${params.get("google_error")}`);
      params.delete("google_error");
      setParams(params, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function connect() {
    setConnecting(true);
    try {
      await startGoogleConnect();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Erro ao iniciar conexão.");
      setConnecting(false);
    }
  }

  const connected = status.data?.connected ?? false;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agenda"
        subtitle="Seus eventos do Google Calendar, sincronizados."
        action={
          connected ? (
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
          ) : (
            <button className="btn-primary" onClick={connect} disabled={connecting}>
              <Plug size={16} />
              {connecting ? "Abrindo..." : "Conectar Google"}
            </button>
          )
        }
      />

      {notice && (
        <div className="card flex items-center gap-2 border-accent/30 bg-accent/10 px-4 py-3 text-sm text-accent">
          <CheckCircle2 size={16} /> {notice}
        </div>
      )}

      {connected && (
        <p className="flex items-center gap-1.5 text-xs text-zinc-500">
          <CheckCircle2 size={13} className="text-success" />
          Conectado como {status.data?.email ?? "conta Google"}
          {status.data?.last_synced_at &&
            ` · última sync ${formatDayLabel(status.data.last_synced_at)} ${formatTime(status.data.last_synced_at)}`}
        </p>
      )}

      <SectionCard title="Próximos 30 dias">
        {events.isLoading ? (
          <Spinner />
        ) : (events.data ?? []).length === 0 ? (
          <EmptyState
            icon={<CalendarDays size={28} />}
            title={connected ? "Nenhum evento por aqui" : "Conecte sua agenda"}
            hint={
              connected
                ? "Clique em Sincronizar para buscar os eventos do Google."
                : "Conecte o Google Calendar para ver seus eventos aqui."
            }
          />
        ) : (
          <ul className="flex flex-col">
            {(events.data ?? []).map((ev) => (
              <li
                key={ev.id}
                className="flex items-start gap-4 border-b border-white/5 py-3 last:border-0"
              >
                <div className="w-16 shrink-0 text-right">
                  <p className="text-sm font-medium text-zinc-200">
                    {ev.all_day ? "Dia todo" : formatTime(ev.starts_at)}
                  </p>
                  <p className="text-[11px] uppercase text-zinc-600">
                    {formatDayLabel(ev.starts_at)}
                  </p>
                </div>
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-accent" />
                <div className="min-w-0 flex-1">
                  <a
                    href={ev.html_link ?? undefined}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm font-medium text-zinc-100 hover:text-accent"
                  >
                    {ev.title}
                  </a>
                  {ev.location && (
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-zinc-500">
                      <MapPin size={12} /> {ev.location}
                    </p>
                  )}
                  {ev.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-zinc-600">
                      {ev.description}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
