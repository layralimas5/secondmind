import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  CalendarDays,
  MapPin,
  RefreshCw,
  Plug,
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
} from "lucide-react";
import type { CalendarEvent } from "@secondmind/shared";
import { PageHeader, SectionCard, Spinner, EmptyState } from "@/components/ui";
import {
  useUpcomingEvents,
  useGoogleStatus,
  useSyncCalendar,
  useDeleteEvent,
  startGoogleConnect,
} from "@/hooks/useEvents";
import { EventModal } from "@/components/EventModal";
import { formatDayLabel, formatTime } from "@/lib/format";

export function AgendaPage() {
  const [params, setParams] = useSearchParams();
  const status = useGoogleStatus();
  const events = useUpcomingEvents(30);
  const sync = useSyncCalendar();
  const removeEvent = useDeleteEvent();
  const [connecting, setConnecting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);

  function openNew() {
    setEditingEvent(null);
    setModalOpen(true);
  }
  function openEdit(ev: CalendarEvent) {
    setEditingEvent(ev);
    setModalOpen(true);
  }
  function onDelete(ev: CalendarEvent) {
    if (window.confirm(`Excluir "${ev.title}"? Também remove do Google.`)) {
      removeEvent.mutate(ev.id);
    }
  }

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
            <div className="flex items-center gap-2">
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
              <button className="btn-primary" onClick={openNew}>
                <Plus size={16} /> Novo evento
              </button>
            </div>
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
                className="group flex items-start gap-4 border-b border-white/5 py-3 last:border-0"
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
                <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                  <button
                    onClick={() => openEdit(ev)}
                    aria-label={`Editar ${ev.title}`}
                    className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/5 hover:text-accent"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    onClick={() => onDelete(ev)}
                    aria-label={`Excluir ${ev.title}`}
                    className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-danger/10 hover:text-danger"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      <EventModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initial={editingEvent}
      />
    </div>
  );
}
