Local Curator Studio: Firebase sign-in + local file editing

Replace these two files in your existing site folder:
  tools/local-admin-server.js
  _local/admin.html
Add this new file:
  _local/admin-auth.js

In PowerShell from your existing site folder:
  npm install firebase-admin
  $env:ADMIN_UIDS="UID_OF_ADMIN_1,UID_OF_ADMIN_2"
  npm run admin
Open http://127.0.0.1:4177/

To find an admin UID, sign in once. The page shows a denied-access message
including that Firebase UID. Add that UID to ADMIN_UIDS and restart the server.
Do not put ADMIN_UIDS into the browser HTML or commit service-account keys.
Set ADMIN_UIDS each time you start a new PowerShell session. Only the UID
list in the local Node process grants access.

In Firebase Console > Authentication > Settings > Authorized domains, add
127.0.0.1 for local browser sign-in. The admin URL must match the server's
127.0.0.1 address. Keep this server local; it listens on 127.0.0.1 only.
Email/password accounts must be created via Firebase Authentication > Users;
Google users appear after first sign-in. Password reset only applies to
email/password accounts. Do not use a public signup page for administrators.

The Firebase web app config in admin-auth.js is public client config, not a
secret. The server verifies Firebase ID tokens and checks ADMIN_UIDS on every
API request, including reads, uploads, saves, backups, and builds. It does
not publish files: commit and push your local site changes to GitHub Pages.

Run the app from http://127.0.0.1:4177/ rather than opening admin.html as a
file or through Live Server. Browser module imports require an internet
connection to Google's Firebase SDK CDN.
