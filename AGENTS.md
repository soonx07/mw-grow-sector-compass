<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Marketing pages are built from shared pieces in `src/components/site/`; sector and brand content lives in `src/lib/sectors.ts` and `src/lib/site.ts`, so pages never hard-code it. Why: one edit updates every page, menu and footer.
- Form submissions go through server functions in `src/lib/contact.functions.ts` that insert with the admin client; tables have RLS on and no visitor policies. Why: visitors must never read enquiries.
- Photos, videos and the logo are served from `public/media/` through `src/assets/media.ts`; retain the original CDN pointers as provenance. Why: independent VPS deployments must not rely on Lovable-only asset routes.
- Member pages live under `src/routes/_authenticated/` behind a client-only Supabase Auth gate; the single auth listener is `AuthProvider` in `src/hooks/use-auth.tsx`. Why: sessions live in the browser, and a second listener thrashes the router.
- Member profiles are created only by the `handle_new_user` signup trigger from sign-up metadata; the app has no insert/update access to `profiles`, and other members' data is read through `get_my_*` database functions. Why: sponsor links and member IDs must not be editable from the browser.
- Money-changing actions (payments, approvals, investments) run only inside `SECURITY DEFINER` database functions called with `supabase.rpc`; financial tables grant the app SELECT only, and plan numbers are read from `plan_settings`, `brokerage_levels` and `reward_milestones`, with `src/lib/plan.ts` used only for on-screen previews. Why: balances must change atomically and never from browser-side arithmetic, and it must work on a self-hosted database.
- Admin pages are `src/routes/_authenticated/admin_.*.tsx` (flat under `/admin/…`), each guarded by `ensureAdmin` and reading other members' data only through `admin_*` database functions or admin RLS; the admin login is the public `/admin/login`. Why: the guard only tidies the UI, the database is what refuses non-admins.
- Payment scanner photos live in the private `payment-qr` storage bucket and are shown through short-lived signed links; a self-hosted database needs that bucket created by its setup script. Why: migrations cannot create buckets.
- Admin actions on a member (edit, block, funds, activation, Leader, direct login, password reset) and changes to the admin's own login require the action password, checked in the database by `admin_guard`; actions needing the service key live in `src/lib/admin.functions.ts` / `site-settings.functions.ts` and call a PIN-checking `admin_*` function as the caller before loading the admin client. Why: the browser must never be the one deciding an admin action is allowed.
- Website-wide settings (prefix, registration, block, popup, news, colours, logo, description) are one public-readable `site_settings` row loaded by the root route through `getSiteSettings`, which falls back to defaults on any error; pictures are in the private `site-assets` bucket behind signed links. Why: a self-hosted database that lacks the table or bucket must not take the site down, and public buckets are not allowed.
- Admin "direct login" opens `/direct-login` in a new tab that `src/lib/direct-login.ts` (imported by the router) switches to tab-only sign-in storage. Why: sign-in is otherwise shared by all tabs and would replace the admin's session.
- Income closings, claims and payout release run only in database functions; `run_due_income_closings` is called hourly by `src/lib/workflows` on Lovable and by pg_cron when self-hosted. Why: no closing may run twice.
