import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Building2,
  Contact,
  Mail,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  CLIENT_STATUS_LABELS,
  type Client,
  type ClientStatus,
  type CreateClientInput,
} from "@secondmind/shared";
import { PageHeader, SectionCard, EmptyState, Spinner } from "@/components/ui";
import { ClientEditModal } from "@/components/ClientEditModal";
import {
  useClients,
  useCreateClient,
  useDeleteClient,
} from "@/hooks/useClients";
import { cn } from "@/lib/cn";

const STATUS_TONE: Record<ClientStatus, string> = {
  lead: "bg-warning/15 text-warning",
  active: "bg-success/15 text-success",
  inactive: "bg-white/5 text-zinc-400",
};

const FILTERS: { value: "all" | ClientStatus; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "lead", label: "Leads" },
  { value: "active", label: "Ativos" },
  { value: "inactive", label: "Inativos" },
];

const EMPTY: CreateClientInput = {
  name: "",
  company: "",
  email: "",
  phone: "",
  status: "active",
  notes: "",
};

function StatusBadge({ status }: { status: ClientStatus }) {
  return (
    <span
      className={cn(
        "rounded-full px-2.5 py-0.5 text-xs font-medium",
        STATUS_TONE[status],
      )}
    >
      {CLIENT_STATUS_LABELS[status]}
    </span>
  );
}

function ClientRow({
  client,
  onDelete,
  onEdit,
}: {
  client: Client;
  onDelete: (id: string) => void;
  onEdit: (c: Client) => void;
}) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="group flex items-center gap-4 rounded-xl border border-white/5 bg-white/[0.02] p-4 transition-colors hover:border-white/10"
    >
      <Link
        to={`/workspace/clientes/${client.id}`}
        className="flex min-w-0 flex-1 items-center gap-4"
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-accent to-accent-soft text-sm font-semibold text-ink-950">
          {client.name.charAt(0).toUpperCase()}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate font-medium text-zinc-100 group-hover:text-white">
              {client.name}
            </p>
            <StatusBadge status={client.status} />
          </div>
          <div className="mt-0.5 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-zinc-500">
            {client.company && (
              <span className="flex items-center gap-1">
                <Building2 size={12} /> {client.company}
              </span>
            )}
            {client.email && (
              <span className="flex items-center gap-1">
                <Mail size={12} /> {client.email}
              </span>
            )}
            {client.phone && (
              <span className="flex items-center gap-1">
                <Phone size={12} /> {client.phone}
              </span>
            )}
          </div>
        </div>
      </Link>

      <div className="flex shrink-0 items-center gap-1">
        <button
          onClick={() => onEdit(client)}
          aria-label={`Editar ${client.name}`}
          className="rounded-lg p-2 text-zinc-500 transition hover:bg-white/5 hover:text-accent"
        >
          <Pencil size={16} />
        </button>
        <button
          onClick={() => onDelete(client.id)}
          aria-label={`Excluir ${client.name}`}
          className="rounded-lg p-2 text-zinc-500 transition hover:bg-danger/10 hover:text-danger"
        >
          <Trash2 size={16} />
        </button>
      </div>
    </motion.div>
  );
}

export function ClientesPage() {
  const { data: clients = [], isLoading } = useClients();
  const createClient = useCreateClient();
  const deleteClient = useDeleteClient();

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<CreateClientInput>(EMPTY);
  const [filter, setFilter] = useState<"all" | ClientStatus>("all");
  const [search, setSearch] = useState("");
  const [editingClient, setEditingClient] = useState<Client | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients
      .filter((c) => filter === "all" || c.status === filter)
      .filter((c) =>
        q === ""
          ? true
          : [c.name, c.company, c.email, c.phone]
              .filter(Boolean)
              .some((v) => v!.toLowerCase().includes(q)),
      );
  }, [clients, filter, search]);

  const counts = useMemo(
    () => ({
      total: clients.length,
      lead: clients.filter((c) => c.status === "lead").length,
      active: clients.filter((c) => c.status === "active").length,
    }),
    [clients],
  );

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.name?.trim()) return;
    await createClient.mutateAsync(form);
    setForm(EMPTY);
    setShowForm(false);
  }

  function onDelete(id: string) {
    if (window.confirm("Excluir este cliente? Esta ação não pode ser desfeita."))
      deleteClient.mutate(id);
  }

  const set = <K extends keyof CreateClientInput>(
    key: K,
    value: CreateClientInput[K],
  ) => setForm((f) => ({ ...f, [key]: value }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clientes"
        subtitle="Workspace · base de clientes."
        action={
          <button
            className="btn-primary"
            onClick={() => setShowForm((v) => !v)}
          >
            {showForm ? <X size={16} /> : <Plus size={16} />}
            {showForm ? "Cancelar" : "Novo cliente"}
          </button>
        }
      />

      {/* Resumo */}
      <div className="grid grid-cols-3 gap-4">
        <SectionCard className="!p-4">
          <p className="text-xs text-zinc-500">Total</p>
          <p className="text-xl font-semibold text-white">{counts.total}</p>
        </SectionCard>
        <SectionCard className="!p-4">
          <p className="text-xs text-zinc-500">Leads</p>
          <p className="text-xl font-semibold text-warning">{counts.lead}</p>
        </SectionCard>
        <SectionCard className="!p-4">
          <p className="text-xs text-zinc-500">Ativos</p>
          <p className="text-xl font-semibold text-success">{counts.active}</p>
        </SectionCard>
      </div>

      {/* Form */}
      <AnimatePresence initial={false}>
        {showForm && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <SectionCard title="Novo cliente">
              <form onSubmit={onSubmit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="c-name">
                      Nome *
                    </label>
                    <input
                      id="c-name"
                      className="input"
                      placeholder="Nome do cliente"
                      value={form.name ?? ""}
                      onChange={(e) => set("name", e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="c-company">
                      Empresa
                    </label>
                    <input
                      id="c-company"
                      className="input"
                      placeholder="Empresa"
                      value={form.company ?? ""}
                      onChange={(e) => set("company", e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="c-email">
                      E-mail
                    </label>
                    <input
                      id="c-email"
                      type="email"
                      className="input"
                      placeholder="email@exemplo.com"
                      value={form.email ?? ""}
                      onChange={(e) => set("email", e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="c-phone">
                      Telefone
                    </label>
                    <input
                      id="c-phone"
                      className="input"
                      placeholder="(00) 00000-0000"
                      value={form.phone ?? ""}
                      onChange={(e) => set("phone", e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="c-status">
                      Status
                    </label>
                    <select
                      id="c-status"
                      className="input"
                      value={form.status ?? "active"}
                      onChange={(e) =>
                        set("status", e.target.value as ClientStatus)
                      }
                    >
                      <option value="lead">Lead</option>
                      <option value="active">Ativo</option>
                      <option value="inactive">Inativo</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="c-notes">
                    Notas
                  </label>
                  <textarea
                    id="c-notes"
                    className="input min-h-20 resize-y"
                    placeholder="Observações sobre o cliente..."
                    value={form.notes ?? ""}
                    onChange={(e) => set("notes", e.target.value)}
                  />
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={createClient.isPending}
                  >
                    {createClient.isPending ? "Salvando..." : "Adicionar cliente"}
                  </button>
                  {createClient.isError && (
                    <span className="text-sm text-danger">
                      {(createClient.error as Error).message}
                    </span>
                  )}
                </div>
              </form>
            </SectionCard>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Filtros + busca */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setFilter(f.value)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-sm transition-colors",
                filter === f.value
                  ? "bg-white/10 font-medium text-white"
                  : "text-zinc-400 hover:bg-white/5 hover:text-zinc-200",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="relative ml-auto w-full sm:w-64">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
          />
          <input
            className="input pl-9"
            placeholder="Buscar por nome, empresa, e-mail..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Buscar clientes"
          />
        </div>
      </div>

      {/* Lista */}
      {isLoading ? (
        <Spinner label="Carregando clientes..." />
      ) : filtered.length === 0 ? (
        <SectionCard>
          <EmptyState
            icon={<Contact size={26} />}
            title={
              clients.length === 0
                ? "Nenhum cliente ainda"
                : "Nenhum cliente neste filtro"
            }
            hint={
              clients.length === 0
                ? "Clique em 'Novo cliente' para cadastrar o primeiro."
                : undefined
            }
          />
        </SectionCard>
      ) : (
        <motion.div layout className="flex flex-col gap-3">
          <AnimatePresence>
            {filtered.map((c) => (
              <ClientRow
                key={c.id}
                client={c}
                onDelete={onDelete}
                onEdit={setEditingClient}
              />
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      <ClientEditModal
        open={!!editingClient}
        onClose={() => setEditingClient(null)}
        client={editingClient}
      />
    </div>
  );
}
