import type { ReactNode } from "react";
import { PageHeader } from "./ui";

/** Placeholder premium para módulos ainda em construção. */
export function ModulePlaceholder({
  title,
  subtitle,
  icon,
  bullets,
}: {
  title: string;
  subtitle: string;
  icon: ReactNode;
  bullets: string[];
}) {
  return (
    <div className="space-y-6">
      <PageHeader title={title} subtitle={subtitle} />
      <section className="card flex flex-col items-center gap-4 p-10 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white/5 text-accent">
          {icon}
        </span>
        <div>
          <p className="text-sm font-medium text-zinc-300">Em construção</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-zinc-500">
            Este módulo está sendo preparado. Em breve você poderá:
          </p>
        </div>
        <ul className="mx-auto flex max-w-sm flex-col gap-2 text-left">
          {bullets.map((b) => (
            <li
              key={b}
              className="flex items-start gap-2 text-sm text-zinc-400"
            >
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
              {b}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
