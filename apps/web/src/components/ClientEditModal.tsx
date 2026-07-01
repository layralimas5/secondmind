import { useEffect, useState, type FormEvent } from "react";
import type { Client, ClientStatus } from "@secondmind/shared";
import { Modal } from "./Modal";
import { useUpdateClient } from "@/hooks/useClients";

export function ClientEditModal({
  open,
  onClose,
  client,
}: {
  open: boolean;
  onClose: () => void;
  client: Client | null;
}) {
  const update = useUpdateClient();
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [status, setStatus] = useState<ClientStatus>("active");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !client) return;
    setError(null);
    setName(client.name);
    setCompany(client.company ?? "");
    setEmail(client.email ?? "");
    setPhone(client.phone ?? "");
    setStatus(client.status);
    setNotes(client.notes ?? "");
  }, [open, client]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!client) return;
    setError(null);
    if (!name.trim()) {
      setError("Informe o nome.");
      return;
    }
    try {
      await update.mutateAsync({
        id: client.id,
        patch: {
          name: name.trim(),
          company: company.trim() || null,
          email: email.trim() || null,
          phone: phone.trim() || null,
          status,
          notes: notes.trim() || null,
        },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar.");
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Editar cliente">
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="ce-name">
              Nome *
            </label>
            <input
              id="ce-name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="ce-company">
              Empresa
            </label>
            <input
              id="ce-company"
              className="input"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="ce-email">
              E-mail
            </label>
            <input
              id="ce-email"
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="ce-phone">
              Telefone
            </label>
            <input
              id="ce-phone"
              className="input"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="ce-status">
              Status
            </label>
            <select
              id="ce-status"
              className="input"
              value={status}
              onChange={(e) => setStatus(e.target.value as ClientStatus)}
            >
              <option value="lead">Lead</option>
              <option value="active">Ativo</option>
              <option value="inactive">Inativo</option>
            </select>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="ce-notes">
            Notas
          </label>
          <textarea
            id="ce-notes"
            className="input min-h-24 resize-y"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        {error && <p className="text-sm text-danger">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary" disabled={update.isPending}>
            {update.isPending ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
