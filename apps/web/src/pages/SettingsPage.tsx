import { useEffect, useState, type FormEvent } from "react";
import { Check, Smartphone, Wifi } from "lucide-react";
import { preferredName } from "@secondmind/shared";
import { PageHeader, SectionCard } from "@/components/ui";
import { useAuth } from "@/auth/AuthProvider";
import { useProfile, useUpdateProfile } from "@/hooks/useProfile";
import { env } from "@/lib/env";

const TIMEZONES = [
  "America/Sao_Paulo",
  "America/Manaus",
  "America/Recife",
  "America/Bahia",
  "America/Cuiaba",
  "America/Rio_Branco",
  "UTC",
];

function ProfileSection() {
  const { user } = useAuth();
  const { data: profile, isLoading } = useProfile();
  const update = useUpdateProfile();

  const [fullName, setFullName] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [timezone, setTimezone] = useState("America/Sao_Paulo");
  const [saved, setSaved] = useState(false);

  // Sincroniza o form quando o profile carrega.
  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name ?? "");
    setDisplayName(profile.display_name ?? "");
    setTimezone(profile.timezone ?? "America/Sao_Paulo");
  }, [profile]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    await update.mutateAsync({
      full_name: fullName.trim() || null,
      display_name: displayName.trim() || null,
      timezone,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  const previewName = preferredName({
    display_name: displayName,
    full_name: fullName,
  });

  return (
    <SectionCard title="Meu perfil">
      <form onSubmit={onSubmit} className="space-y-5">
        <div className="flex items-center gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-accent to-accent-soft text-lg font-semibold text-ink-950">
            {(previewName[0] ?? "U").toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="text-sm text-zinc-400">Você será chamada de</p>
            <p className="truncate text-lg font-semibold text-white">
              {previewName}
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="display_name">
              Como você quer ser chamada
            </label>
            <input
              id="display_name"
              className="input"
              placeholder="Ex.: Layra"
              value={displayName}
              maxLength={60}
              onChange={(e) => setDisplayName(e.target.value)}
            />
            <p className="mt-1 text-[11px] text-zinc-600">
              Aparece na saudação do dashboard.
            </p>
          </div>
          <div>
            <label className="label" htmlFor="full_name">
              Nome completo
            </label>
            <input
              id="full_name"
              className="input"
              placeholder="Seu nome completo"
              value={fullName}
              maxLength={120}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="email">
              E-mail
            </label>
            <input
              id="email"
              className="input opacity-60"
              value={user?.email ?? ""}
              disabled
            />
          </div>
          <div>
            <label className="label" htmlFor="timezone">
              Fuso horário
            </label>
            <select
              id="timezone"
              className="input"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
            >
              {TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="btn-primary"
            disabled={update.isPending || isLoading}
          >
            {update.isPending ? "Salvando..." : "Salvar perfil"}
          </button>
          {saved && (
            <span className="flex items-center gap-1.5 text-sm text-success">
              <Check size={15} /> Salvo
            </span>
          )}
          {update.isError && (
            <span className="text-sm text-danger">
              {(update.error as Error).message}
            </span>
          )}
        </div>
      </form>
    </SectionCard>
  );
}

export function SettingsPage() {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <PageHeader title="Configurações" subtitle="Perfil e acesso." />

      <ProfileSection />

      <SectionCard title="Acesso na rede (PC + celular)">
        <div className="space-y-3 text-sm text-zinc-400">
          <p className="flex items-start gap-2">
            <Wifi size={16} className="mt-0.5 shrink-0 text-accent" />
            Conecte o celular no mesmo Wi-Fi do PC.
          </p>
          <p className="flex items-start gap-2">
            <Smartphone size={16} className="mt-0.5 shrink-0 text-accent" />
            No celular, acesse{" "}
            <code className="text-zinc-200">http://IP-DO-PC:5173</code> (descubra o
            IP com <code className="text-zinc-200">ipconfig</code>).
          </p>
          <p className="text-xs text-zinc-600">
            API em <code className="text-zinc-400">{env.VITE_API_URL}</code>. ID do
            usuário:{" "}
            <code className="font-mono text-zinc-500">{user?.id}</code>
          </p>
        </div>
      </SectionCard>
    </div>
  );
}
