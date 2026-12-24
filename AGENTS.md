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

## Refúgio architecture
- Use TanStack Start routes and shared RefugioShell for the web PWA; keep manifest-only installation separate from messaging workers to avoid stale previews.
- Store all personal data in Lovable Cloud with owner RLS and consent checks; profile deletion cascades to all app records.
- Keep AI calls in server helpers through @lovable.dev/ai-gateway; scripture text is retrieved from imported Bible rows and never model output.

## Owner-selected workflow
- GitHub is the source of truth for all implementation and database migration changes.
- Lovable is used only as a read-only visual preview; do not use its editor or AI to modify code or schema.
- Track Supabase schema changes in `supabase/migrations/` and apply them through the connected Supabase project or Supabase CLI after verification.
- Keep generated files generated and never commit secrets or private keys.
