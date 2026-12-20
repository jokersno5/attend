# Project memory

## Product intent & audience

- Event management application (イベント管理アプリ) for creating, editing, and administering events.
- Japanese-language UI; user communicates in Japanese.
- Includes user-facing event creation/editing, a dashboard, and an admin panel.
- Dashboard shows per-event member attendance status (メンバーの出欠状況) with counts for 出席/欠席/未定/未回答.
- Admin panel includes a 「種類」management screen (event type/category CRUD) with name and color fields.

## Brand personality & voice

- User-facing copy in Japanese (e.g. 開始時間, 終了時間, 集合時間, 未回答者, 全員回答済みです).
- Professional, functional tone appropriate for event scheduling tools.

## Visual design & UX direction

- Framework: Vite + React, JSX with Tailwind CSS, Lucide React icons; path alias `@/` → `src/`.
- Event creation/editing share a common modal (`EventModal`); admin panel (`AdminPanel`) has its own form with similar time inputs.
- Time selection: separate hour/minute dropdowns; minutes in 5-minute increments (pre-existing odd values kept so saved data renders correctly).
- Preferred pattern: additive UI (tabs/filters/accordions) matching existing component styles rather than new layouts.
- Avoid cookie-cutter layouts; polished, production-worthy UI.
- Dashboard event cards highlight events where the logged-in user has no response: amber border (`border-2 border-amber-400`), faint amber background (`bg-amber-50/60`), and a small 「未回答」 badge. Answered events keep the default card style. Past events are excluded. Highlight clears reactively after responding, without page reload.
- 種類 screen: edit in place via a per-row 「編集」 button (pencil icon) for 種類名 and カラー; existing add form and delete buttons left intact.

## Decisions, constraints & rationale

- Supabase backend; never change table structure, data formats, or column names (`event_date`, `end_time`, `meet_time`, etc.).
- Attendance aggregation: members from the existing profiles-based member list minus those with any response (出席/欠席/未定) for the event = 未回答者.
- Dashboard "未回答" count and the unanswered-member list must share the same calculation logic so counts always match.
- When unanswered count is 0, show a friendly message (e.g. 全員回答済みです) instead of an empty list.
- "My response exists" check uses logged-in user ID against each event's attendance data; absence of any 出席/欠席/未定 record = 未回答.
- Changes must be scoped to the specific component/screen; no unrelated refactoring; prefer minimal diffs reusing existing forms.
- Existing 出席/欠席/未定 displays, buttons, and ordering must remain untouched.
- No extra UI packages beyond template defaults (Tailwind, Lucide React) unless explicitly requested.
- The Supabase type definitions file must not be emptied — an empty file caused `supabaseUrl is required` build/runtime errors; it was restored.
- Supabase connection settings (URL/key) must never be committed to memory; they live in env/config files. A missing settings file once caused a blank-page crash; a fallback was added in the DB client so the app degrades gracefully instead of throwing on startup. Keep this fallback when editing the client.

## Open questions & assumptions

- Assumed a `start_time` column exists alongside `end_time` and `meet_time` (not confirmed).
- Exact Supabase schema/table names undocumented; confirmed columns: `event_date`, `end_time`, `meet_time`; attendance/responses link member/user IDs to events (table name, e.g. `attendances`, unconfirmed).
- Whether recurring events or timezone handling exist is unknown.