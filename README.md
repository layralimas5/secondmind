# SecondMind OS

Sua **segunda mente**, self-hosted: agenda (Google Calendar), tasks, financeiro e
mais, num dashboard central dark. Roda no seu PC e fica acessível pelo navegador —
inclusive do celular na mesma rede.

## Stack

- **Web:** React + TypeScript + Vite + Tailwind CSS + Framer Motion
- **API:** Node + TypeScript + Fastify (OAuth Google Calendar + sync)
- **Dados/Auth:** Supabase (Postgres + Auth + RLS)
- **Monorepo:** npm workspaces (`apps/web`, `apps/api`, `packages/shared`)

## Estrutura

```
secondmind-os/
├─ apps/
│  ├─ web/      # frontend (dashboard dark)
│  └─ api/      # backend (Google Calendar)
├─ packages/
│  └─ shared/   # tipos + schemas zod compartilhados
└─ supabase/
   └─ migrations/  # SQL do schema + RLS
```

## Setup

1. **Dependências**
   ```bash
   npm install
   ```

2. **Supabase**
   - Crie um projeto em https://supabase.com.
   - Em *SQL Editor*, rode o conteúdo de `supabase/migrations/0001_init.sql`.
   - Em *Authentication > Providers*, mantenha Email habilitado e crie seu usuário
     (ou use *Authentication > Users > Add user*).

3. **Variáveis de ambiente**
   ```bash
   cp .env.example .env
   ```
   Preencha as chaves do Supabase e (opcional) do Google Calendar.

4. **Google Calendar (opcional, p/ sync de agenda)**
   - Google Cloud Console > *APIs & Services* > habilite **Google Calendar API**.
   - *Credentials* > *OAuth client ID* > *Web application*.
   - Redirect URI: `http://localhost:4000/auth/google/callback`.
   - Copie *Client ID* e *Client Secret* para o `.env`.

5. **Rodar**
   ```bash
   npm run dev
   ```
   - Web: http://localhost:5173
   - API: http://localhost:4000

## Acessar pelo celular (mesma rede)

1. Descubra o IP do PC na LAN: `ipconfig` (ex.: `192.168.0.10`).
2. No `.env`, ajuste `VITE_API_URL=http://192.168.0.10:4000`.
3. No celular, acesse `http://192.168.0.10:5173`.
4. Libere as portas 5173 e 4000 no Firewall do Windows se necessário.

## Roadmap

- [x] Fundação: monorepo, auth, dashboard central dark
- [ ] Módulo Agenda (Google Calendar sync bidirecional)
- [ ] Módulo Tasks (projetos, prioridades, subtarefas)
- [ ] Módulo Financeiro (receitas/despesas, categorias, gráficos)
- [ ] Módulo Notas / Programação
- [ ] Insights da "segunda mente" (resumos com Claude)
