import { useEffect, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Wallet } from "lucide-react";
import type { Profile } from "@secondmind/shared";
import { Modal } from "./Modal";
import { useUpdateProfile } from "@/hooks/useProfile";
import { parseReaisToCents } from "@/lib/format";

/**
 * Define o saldo inicial da conta (base do "Saldo em conta"). A partir dele o
 * sistema soma receitas recebidas e subtrai despesas pagas para acompanhar o
 * saldo real do banco de forma contínua.
 */
export function OpeningBalanceModal({
  open,
  onClose,
  profile,
}: {
  open: boolean;
  onClose: () => void;
  profile: Profile | null | undefined;
}) {
  const update = useUpdateProfile();
  const qc = useQueryClient();

  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setAmount(
      profile?.opening_balance_cents
        ? (profile.opening_balance_cents / 100).toString().replace(".", ",")
        : "",
    );
    setDate(profile?.opening_balance_on ?? "");
  }, [open, profile]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const cents = parseReaisToCents(amount);
    try {
      await update.mutateAsync({
        opening_balance_cents: cents,
        opening_balance_on: date || null,
      });
      // O saldo em conta depende do profile: força o recálculo do agregado.
      await qc.invalidateQueries({ queryKey: ["transactions", "account-balance"] });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar.");
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Saldo inicial da conta">
      <form onSubmit={onSubmit} className="space-y-4">
        <p className="flex items-start gap-2 rounded-xl border border-white/5 bg-white/[0.02] p-3 text-[13px] text-zinc-400">
          <Wallet size={16} className="mt-0.5 shrink-0 text-accent" />
          <span>
            Informe quanto havia na conta no ponto de partida. O “Saldo em conta”
            passa a ser esse valor mais as receitas recebidas, menos as despesas
            pagas, daí em diante.
          </span>
        </p>

        <div>
          <label className="label" htmlFor="ob-amount">
            Saldo inicial (R$)
          </label>
          <input
            id="ob-amount"
            className="input"
            inputMode="decimal"
            placeholder="0,00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            autoFocus
          />
        </div>

        <div>
          <label className="label" htmlFor="ob-date">
            A partir de (opcional)
          </label>
          <input
            id="ob-date"
            type="date"
            className="input"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <p className="mt-1 text-[11px] text-zinc-600">
            Só os lançamentos nesta data ou depois entram no acumulado. Deixe
            vazio para considerar todo o histórico.
          </p>
        </div>

        {error && <p className="text-sm text-danger">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="submit"
            className="btn-primary"
            disabled={update.isPending}
          >
            {update.isPending ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
