# cxes-chat maintenance

- Run npm ci separately in server and client. Keep their lockfiles independent and use public npm tarball URLs.
- Run npm run build in each directory and npm test in server. Cover changes to auth, SQLite or the WebSocket hub with Vitest.
- Keep JWT_SECRET server-side. Use disposable SQLite files for tests and keep protocol changes in sync with README.md and the React client.
