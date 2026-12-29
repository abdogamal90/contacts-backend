# Security notes

## JWT secret

`JWT_SECRET` is required and must be at least 32 characters. The app refuses to start with a missing
or short value, and with a secret that was once committed to this repository's git history
(only its SHA-256 hash is stored, in `src/config/index.js`).

Generate one:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### Rotating the secret

1. Generate a new value as above and store it in your password manager or other private backup.
2. Set `JWT_SECRET` in the production environment (Railway variables or the host's `.env`) and redeploy.
3. Every token signed with the old secret stops working; all users sign in again (tokens last 1 hour).
4. Update local `.env` files. Never commit `.env`; use `.env.example` as the template.

Rotating is required whenever the value has appeared in git history, logs or chat. Removing it from
a later commit does not remove it from history.
