import { useEffect, useState, type FormEvent } from "react";
import { Check, MessageCircle, Sparkles } from "lucide-react";
import {
  ASSISTANT_TONE_LABELS,
  DEFAULT_ASSISTANT_NAME,
  type AssistantTone,
} from "@secondmind/shared";
import { PageHeader, SectionCard } from "@/components/ui";
import { useProfile, useUpdateProfile } from "@/hooks/useProfile";
import { cn } from "@/lib/cn";

const TONES = Object.keys(ASSISTANT_TONE_LABELS) as AssistantTone[];

export function AssistantPage() {
  const { data: profile, isLoading } = useProfile();
  const update = useUpdateProfile();

  const [name, setName] = useState("");
  const [tone, setTone] = useState<AssistantTone>("calorosa");
  const [instructions, setInstructions] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setName(profile.assistant_name ?? "");
    setTone(profile.assistant_tone ?? "calorosa");
    setInstructions(profile.assistant_instructions ?? "");
  }, [profile]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    await update.mutateAsync({
      assistant_name: name.trim() || null,
      assistant_tone: tone,
      assistant_instructions: instructions.trim() || null,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  const shownName = name.trim() || DEFAULT_ASSISTANT_NAME;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assistente"
        subtitle="Configure como sua assistente se chama, o tom e o que ela deve priorizar."
      />

      <SectionCard title="Personalização">
        <form onSubmit={onSubmit} className="space-y-5">
          <div className="flex items-center gap-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-accent/15 text-accent">
              <Sparkles size={22} />
            </span>
            <div className="min-w-0">
              <p className="text-sm text-zinc-400">Sua assistente</p>
              <p className="truncate text-lg font-semibold text-white">
                {shownName}
              </p>
            </div>
          </div>

          <div>
            <label className="label" htmlFor="a-name">
              Nome da assistente
            </label>
            <input
              id="a-name"
              className="input"
              placeholder={DEFAULT_ASSISTANT_NAME}
              value={name}
              maxLength={40}
              onChange={(e) => setName(e.target.value)}
            />
            <p className="mt-1 text-[11px] text-zinc-600">
              Como ela se apresenta e é chamada na conversa.
            </p>
          </div>

          <div>
            <span className="label">Tom de voz</span>
            <div className="grid grid-cols-3 gap-2">
              {TONES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTone(t)}
                  className={cn(
                    "rounded-lg border px-2 py-2 text-center text-sm transition-colors",
                    tone === t
                      ? "border-accent/40 bg-accent/10 text-white"
                      : "border-white/10 text-zinc-400 hover:bg-white/5",
                  )}
                >
                  {ASSISTANT_TONE_LABELS[t]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label" htmlFor="a-instructions">
              Instruções personalizadas
            </label>
            <textarea
              id="a-instructions"
              className="input min-h-28 resize-y"
              placeholder="Ex.: me chame pelo apelido, sempre cheque minhas cobranças atrasadas, prefira respostas curtas…"
              value={instructions}
              maxLength={2000}
              onChange={(e) => setInstructions(e.target.value)}
            />
            <p className="mt-1 text-[11px] text-zinc-600">
              A assistente segue isso com prioridade em toda conversa.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              className="btn-primary"
              disabled={update.isPending || isLoading}
            >
              {update.isPending ? "Salvando..." : "Salvar configurações"}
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

      <SectionCard title="Como conversar">
        <p className="flex items-start gap-2 text-sm text-zinc-400">
          <MessageCircle size={16} className="mt-0.5 shrink-0 text-accent" />
          A conversa fica no botão flutuante{" "}
          <Sparkles size={13} className="mx-0.5 inline text-accent" /> no canto
          inferior direito — disponível em qualquer tela. Aqui você só ajusta o
          comportamento dela.
        </p>
      </SectionCard>
    </div>
  );
}
