# ZDIA website with admin dashboard

Requires Node.js 18 or later. No npm packages are required.

## Run locally (PowerShell)
Set a unique password of at least 12 characters:
```powershell
$env:ZDIA_ADMIN_PASSWORD = "replace-with-a-long-unique-password"
node server.js
```
Open http://localhost:3000 for the website and http://localhost:3000/admin for editing.

## Public hosting
Deploy this folder to a Node.js hosting service with a persistent disk. Set ZDIA_ADMIN_PASSWORD as a secret environment variable, PORT to the host's assigned port if required, and ZDIA_SECURE_COOKIE=1 when using HTTPS. Run `node server.js`. Configure HTTPS at the hosting service. Mount persistent storage at the app's data directory. Static-only hosting cannot run the admin backend.

Changes are stored in data/site.json, with the previous version in data/site.json.previous. Keep backups. The first start copies seed.json into the data directory. Sessions expire after eight hours and are reset when the server restarts. Use a single server instance with this file-based storage. Never commit passwords or publish the data directory.

The admin can edit the homepage, mission, programs, leadership profiles, contact and recruitment links, and upload images. The public site reads saved content from the server. The initial links are from the supplied reference site. Replace them in the dashboard as needed.

The design is inspired by the recording. Placeholder leadership entries can be replaced with your own names, photos and profile links.
