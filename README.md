# ZDIA Studio

A public, responsive Roblox roleplay agency website with a password-protected personal editor.

## Editing

Open /admin and sign in with the administrator password. Edit content, colors, typography, images, home section order and visibility, divisions, leadership, links and policies. Preview changes before publishing. Contact messages and briefing signups appear in the private inbox. Signups are recorded for review; the site does not send emails automatically.

## Running locally

Use Node.js 18 or newer. Set a unique ZDIA_ADMIN_PASSWORD of at least 12 characters, then run `npm start`. Open http://localhost:3000 and http://localhost:3000/admin.

## Hosting and storage

Run `npm start` on a Node host with HTTPS. Set ZDIA_ADMIN_PASSWORD as a secret environment variable and ZDIA_SECURE_COOKIE=1 when using HTTPS. Never commit secrets or the data directory.

Without durable storage, edits and inbox entries can disappear on restart or redeploy. Download content backups from the editor. A persistent disk can be configured with ZDIA_DATA_DIR pointing to its mounted directory. Use one server instance for file storage.

For GitHub-backed storage, set ZDIA_GITHUB_REPO to the owner/name of a **private** repository and ZDIA_GITHUB_TOKEN to a fine-grained token restricted to that repository with Contents read/write permission. The server creates a separate `zdia-content` branch and stores content and inbox there. Do not make the repository public. Keep the token in the host's secret environment settings. This mode requires network access to GitHub and a single server instance.

The public artwork and initial content were taken from the supplied ZDIA reference site. Policy links initially point to the reference site and can be updated in the editor.
