# 01 — Product Specification

## 1. Purpose

One platform, two isolated environments:

- **Command Centre** (private, `dash.mouetaz.com`): the owner's secure dashboard for logging, idea management, planning and running the portfolio, reachable from any device.
- **Engineering Portfolio** (`mouetaz.com`): an invite-only professional portfolio delivered as an interactive "From blueprint to build" journey.

## 2. Users

| User | Description | Can access |
|---|---|---|
| Owner | Mouetaz Ziani; the only dashboard user | Everything |
| Invited visitor | A named person (e.g. a recruiter) holding a valid personal invite link | Full portfolio for the lifetime of their invite |
| Uninvited visitor | Anyone else | Teaser page, request-access form, privacy notice |
| Requester | An uninvited visitor who submits the request-access form | Their submission only (no account) |

## 3. Portfolio (public side)

### 3.1 Pages and routes

| Route | Content | Access |
|---|---|---|
| `/` | **Teaser**: a short 3D intro (blueprint sheet unfolding to reveal name and role, under 10 s, skippable), one-line pitch, "Request access" call to action. If the visitor holds a valid session, redirect to `/journey` | Public |
| `/request-access` | Form: name, email, organisation, role, reason (max 1,000 characters), preferred journey (optional). Bot protection (Turnstile) and rate limiting | Public |
| `/i#{token}` | Invite landing. The secret token sits after the `#`, so browsers never send it to the server (it can't reach logs, referrers or link-preview bots). The page reads it, asks the server for the first name and shows "Welcome, {first name}" and a **Continue** button. Nothing changes until Continue, which redeems the invite by POST | Public (valid token) |
| `/welcome` | Entry screen: choose a journey (Creative / Technical / Direct) and a mode (Blueprint / Minimal). If the invite has a preset journey, it is pre-selected and one click continues | Invited |
| `/journey` | The 5-section journey (see 02_DESIGN_3D_SPEC) | Invited |
| `/projects/{slug}` | Project detail (deep-linkable, shareable only with a session) | Invited |
| `/cv` | CV inside the "phone app" UI, with a download button for the PDF | Invited |
| `/contact` | Contact form (Turnstile, rate limited) | Invited |
| `/expired` | Friendly "your access has ended" page with a request-access link | Public |
| `/privacy` | Privacy notice | Public |

A persistent header (name, section navigation, journey and mode switchers, progress indicator) is always visible. The 3D scene is never the only way to navigate.

### 3.2 Journeys (visitor-chosen; switchable at any time)

| Journey | Intended for | Behaviour |
|---|---|---|
| **Creative** | Design-led and creative recruiters | Full cinematic Blueprint build; extended storytelling, process sketches, richer transitions and interactions |
| **Technical** | Engineering and technical recruiters | Blueprint build with dimensions, annotations, spec tables, methods and tools; less cinematic, more data |
| **Direct** | Time-poor or non-technical readers | Concise: final assembly as one image, key achievements, experience summary, CV download prominent; readable in about 2 minutes |

Mode (Blueprint or Minimal) is independent of journey. Minimal is suggested automatically when the device prefers reduced motion, has no WebGL2, or fails the performance check. Choices persist for the session and can be changed in the header.

### 3.3 Sections (all journeys)

1. **Blueprint**: introduction, industrial planning.
2. **Experience**: career timeline as an assembly line (automotive vehicle build).
3. **Projects**: small robotics projects as exploded-view modules.
4. **CV**: a phone assembles, its screen powers on, and the CV is shown as an app the visitor navigates; downloading the PDF is a short "form submit" interaction.
5. **Contact**: outdoors and terrain; contact form at the "trailhead".

### 3.4 Invites (owner-managed, visitor-facing behaviour)

- Each invite belongs to one named person, has a **lifetime** (default 4 weeks, adjustable per invite) and an optional **preset journey**.
- The link **rotates every 7 days from the invite's creation date**. The next link becomes available **24 hours before** the current one expires and appears in the owner's "Links to send" list; it works as soon as it is sent. The old link stops working at the end of its 7 days. The full link is shown when the owner copies it (it is never stored); a lost link can be re-issued, which cancels the previous one.
- When the lifetime ends, no new link is generated; the visitor sees `/expired`.
- Each invite works on **up to 3 devices**. A 4th device is refused and the owner is alerted. A device that redeemed an earlier weekly link keeps its slot when it opens the next one, and the owner can remove a device to free its slot.
- The owner can **revoke** an invite at any time; access ends on the visitor's next request.
- Invites are **sent manually** by the owner for now (copy or share buttons). Automatic email is a future feature (08_FUTURE_ROADMAP).

### 3.5 Analytics (basic only)

Record: which invite, when, how often, and which sections were viewed. No device fingerprinting, no third-party analytics, no cookies beyond what's strictly needed. Data is deleted automatically after **6 months**. Explain it in the privacy notice.

### 3.6 Acceptance criteria (portfolio)

- An uninvited visitor can't reach any gated route or gated asset (pages, JSON, images, CV PDF); attempts return the teaser or `/expired`, never content.
- A valid invite redeemed on device 1–3 grants access; device 4 is refused; a device keeps its slot across weekly links; a revoked or expired link is refused immediately.
- All content is fully usable in Minimal mode with no WebGL, by keyboard and screen reader.
- Switching journey or mode never loses the visitor's place.

## 4. Command Centre (private dashboard)

Navigation: Home, Ideas, Journal, Tasks & Goals, Projects, Vault, Portfolio, Security, Settings. Global search (Ctrl/Cmd+K), quick-capture shortcut (`N`), dark Blueprint theme with subtle animated grid accents. Fully usable on a phone. Online-only for now, with a sync-ready data model (see 08).

| Module | Features | Acceptance criteria |
|---|---|---|
| **Home** | Today's tasks, recent ideas, "Links to send" (invites due), alerts, backup and health status | Loads in under 1.5 s on a warm session; all widgets link to their module |
| **Ideas** | Fast capture (title plus optional note), tags, priority, kanban stages (Inbox → Exploring → Developing → Parked → Done), convert to project or task, link ideas together | Capture in 2 interactions; drag-and-drop with keyboard alternative |
| **Journal** | Timestamped Markdown entries, tags, mood (optional), **end-to-end encrypted**, full-text search in the browser after unlock | The database only ever contains ciphertext for journal titles, bodies, tags and mood (automated test) |
| **Tasks & Goals** | Tasks (due date, priority, status, linked project or goal), goals with measurable progress and milestones, overdue view; dates and recurrence follow the owner's time zone | Recurring tasks (daily, weekly, monthly); progress recalculates automatically |
| **Projects** | Status, description, links, notes, linked tasks, ideas and vault files; **Publish to portfolio** creates or updates a showcase (preview before publish) | Publishing copies only the selected public fields to the published store; unpublish removes them |
| **Vault** | Upload, preview and download files, **end-to-end encrypted** (names and metadata too), folders and tags, link to projects and ideas | Storage only ever contains ciphertext; works up to 100 MB per file (chunked) |
| **Portfolio** | Edit published content (sections, experience, showcases, CV PDF, images); manage invites (create, preset journey, lifetime, revoke, device list with remove, links to send, copy or share, re-issue a lost link); review access requests (approve → creates an invite; decline); contact messages; basic analytics | Every action is audited; creating an invite requires a fresh passkey confirmation |
| **Security** | Login history, active sessions (sign out remotely), passkeys, audit log (with integrity check), alerts, backup history and last restore drill, health checks, free-tier usage | Audit integrity verification passes; "Sign out everywhere" works |
| **Settings** | Passkeys, recovery codes, encryption passphrase change, recovery kit, export all data (JSON and Markdown, assembled and decrypted in the browser), retention settings, time zone | Export can be re-imported into a fresh instance (round-trip test) |

## 5. Content approach

The owner's content isn't ready. Build with **clearly labelled sample content** stored as seed data in the local and staging databases only, never production. Also produce `docs/CONTENT_GUIDE.md` with templates and word counts for: tagline, about, each experience entry, each project (problem → approach → result → tools → images), skills, CV PDF guidance, and alt-text guidance. The owner enters real content through the dashboard.

## 6. Non-goals (for now)

Offline editing and sync, automatic invite emails, multi-user dashboards, comments or public sign-up, payments, ads, third-party trackers, server-side search of encrypted content.
