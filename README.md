# AtletaPRO — Nutrição, Ginásio & Futebol (PWA)

Aplicação web PWA mobile-first em Português de Portugal (PT-PT) para gestão diária de nutrição, treinos de ginásio, futebol, hidratação e recuperação para ganho de massa muscular limpo (+0,25 a +0,35 kg/semana).

## Stack
- **Frontend:** React + Vite + TypeScript + Tailwind CSS + Lucide Icons + Recharts
- **PWA:** `manifest.json`, ícones e Service Worker instaláveis em iOS, Android e PC
- **Persistência:** Supabase (Auth + Postgres com RLS) com fallback local imediato via `localStorage` + Exportar/Importar JSON

## Correr localmente
```bash
npm install
npm run dev
```

## Ligar Supabase (opcional — sincronização Telemóvel + PC)
1. Executa `supabase/schema.sql` no SQL Editor do teu projeto Supabase.
2. Cria um ficheiro `.env.local` na raiz do projeto (nunca enviado para o GitHub):
   ```env
   VITE_SUPABASE_URL=https://o-teu-projeto.supabase.co
   VITE_SUPABASE_ANON_KEY=a-tua-anon-key
   ```
3. Reinicia o servidor (`npm run dev`) e inicia sessão em **Definições → Sincronização**.

## Publicar grátis na Vercel
1. Importa este repositório na [Vercel](https://vercel.com).
2. Adiciona `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` em **Settings → Environment Variables**.
3. Instala no telemóvel pelo browser (**Adicionar ao ecrã principal** / **Instalar aplicação**).
