import { format, isToday } from "date-fns";
import type { CalendarEvent } from "@secondmind/shared";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/cn";

const HOUR_PX = 56; // altura de 1 hora na linha do tempo

interface Timed {
  ev: CalendarEvent;
  startMin: number;
  endMin: number;
}

interface Placed extends Timed {
  col: number;
  cols: number;
}

/** Distribui eventos que se sobrepõem em colunas lado a lado. */
function layout(items: Timed[]): Placed[] {
  const sorted = [...items].sort(
    (a, b) => a.startMin - b.startMin || a.endMin - b.endMin,
  );
  const out: Placed[] = [];
  let cluster: (Timed & { col: number })[] = [];
  let columns: number[] = [];
  let clusterEnd = -1;

  const flush = () => {
    const cols = columns.length || 1;
    for (const it of cluster) out.push({ ...it, cols });
    cluster = [];
    columns = [];
  };

  for (const it of sorted) {
    if (cluster.length && it.startMin >= clusterEnd) {
      flush();
      clusterEnd = -1;
    }
    let placed = -1;
    for (let i = 0; i < columns.length; i++) {
      const colEnd = columns[i];
      if (colEnd !== undefined && colEnd <= it.startMin) {
        columns[i] = it.endMin;
        placed = i;
        break;
      }
    }
    if (placed === -1) {
      columns.push(it.endMin);
      placed = columns.length - 1;
    }
    cluster.push({ ...it, col: placed });
    clusterEnd = Math.max(clusterEnd, it.endMin);
  }
  flush();
  return out;
}

/** Linha do tempo de um dia — mostra os compromissos e as brechas entre eles. */
export function AgendaTimeline({
  day,
  events,
  onEditEvent,
  onNewOnDay,
}: {
  day: Date;
  events: CalendarEvent[];
  onEditEvent: (ev: CalendarEvent) => void;
  onNewOnDay: (dateStr: string) => void;
}) {
  const dayStart = new Date(day);
  dayStart.setHours(0, 0, 0, 0);
  const dayStartMs = dayStart.getTime();
  const dayEndMs = dayStartMs + 86400000;
  const dayStr = format(day, "yyyy-MM-dd");

  const allDay = events.filter((e) => e.all_day);

  const timed: Timed[] = [];
  for (const e of events) {
    if (e.all_day) continue;
    const s = Math.max(new Date(e.starts_at).getTime(), dayStartMs);
    const en = Math.min(new Date(e.ends_at).getTime(), dayEndMs);
    const startMin = Math.floor((s - dayStartMs) / 60000);
    let endMin = Math.ceil((en - dayStartMs) / 60000);
    if (endMin <= startMin) endMin = startMin + 30; // mínimo visível
    timed.push({ ev: e, startMin, endMin });
  }

  // Janela de horas: 7h–20h por padrão, expandindo para caber os eventos.
  let startHour = 7;
  let endHour = 20;
  for (const t of timed) {
    startHour = Math.min(startHour, Math.floor(t.startMin / 60));
    endHour = Math.max(endHour, Math.ceil(t.endMin / 60));
  }
  startHour = Math.max(0, startHour);
  endHour = Math.min(24, Math.max(endHour, startHour + 1));

  const hours: number[] = [];
  for (let h = startHour; h <= endHour; h++) hours.push(h);
  const pxPerMin = HOUR_PX / 60;
  const totalHeight = (endHour - startHour) * HOUR_PX;
  const laid = layout(timed);

  // Linha do "agora" (só quando é hoje e dentro da janela).
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const showNow =
    isToday(day) && nowMin >= startHour * 60 && nowMin <= endHour * 60;

  return (
    <div className="min-w-[26rem]">
      {allDay.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-1.5 pl-14">
          {allDay.map((e) => (
            <button
              key={e.id}
              onClick={() => onEditEvent(e)}
              className={cn(
                "rounded-lg px-2 py-1 text-xs transition hover:brightness-125",
                !e.color && "bg-accent/15 text-accent",
              )}
              style={
                e.color
                  ? { backgroundColor: `${e.color}26`, color: e.color }
                  : undefined
              }
            >
              {e.title}
            </button>
          ))}
        </div>
      )}

      <div className="relative" style={{ height: totalHeight }}>
        {/* Linhas e rótulos das horas */}
        {hours.map((h) => (
          <div
            key={h}
            className="absolute inset-x-0 flex items-start"
            style={{ top: (h - startHour) * HOUR_PX }}
          >
            <span className="w-14 -translate-y-2 pr-2 text-right text-[11px] tabular-nums text-zinc-500">
              {String(h).padStart(2, "0")}:00
            </span>
            <div className="flex-1 border-t border-white/5" />
          </div>
        ))}

        {/* Área clicável para criar evento nas brechas */}
        <button
          onClick={() => onNewOnDay(dayStr)}
          aria-label="Novo evento neste dia"
          className="absolute inset-y-0 left-14 right-0 rounded-lg transition-colors hover:bg-white/[0.02]"
        />

        {/* Linha do agora */}
        {showNow && (
          <div
            className="pointer-events-none absolute left-14 right-0 z-10 flex items-center"
            style={{ top: (nowMin - startHour * 60) * pxPerMin }}
          >
            <span className="h-2 w-2 -translate-x-1 rounded-full bg-danger" />
            <div className="h-px flex-1 bg-danger/70" />
          </div>
        )}

        {/* Eventos posicionados por horário */}
        <div className="pointer-events-none absolute inset-y-0 left-14 right-0">
          {laid.map(({ ev, startMin, endMin, col, cols }) => {
            const top = (startMin - startHour * 60) * pxPerMin;
            const height = Math.max((endMin - startMin) * pxPerMin, 22);
            const widthPct = 100 / cols;
            return (
              <button
                key={ev.id}
                onClick={() => onEditEvent(ev)}
                style={{
                  top,
                  height,
                  left: `${col * widthPct}%`,
                  width: `calc(${widthPct}% - 4px)`,
                  ...(ev.color
                    ? {
                        backgroundColor: `${ev.color}22`,
                        borderColor: `${ev.color}66`,
                      }
                    : {}),
                }}
                className={cn(
                  "pointer-events-auto absolute overflow-hidden rounded-lg border px-2 py-1 text-left transition hover:brightness-125",
                  !ev.color && "border-accent/30 bg-accent/15",
                )}
              >
                <p
                  className="truncate text-xs font-medium text-zinc-100"
                  style={ev.color ? { color: ev.color } : undefined}
                >
                  {ev.title}
                </p>
                {height > 32 && (
                  <p className="truncate text-[10px] text-zinc-400">
                    {formatTime(ev.starts_at)}–{formatTime(ev.ends_at)}
                    {ev.location ? ` · ${ev.location}` : ""}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {allDay.length === 0 && timed.length === 0 && (
        <p className="mt-3 pl-14 text-sm text-zinc-500">
          Dia livre — nenhum compromisso. Clique na linha do tempo para
          adicionar.
        </p>
      )}
    </div>
  );
}
