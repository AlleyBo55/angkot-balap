# Security and release checks

## Report a problem

Contact the [repository owner](https://github.com/AlleyBo55) privately. If you have no private channel, open a public issue requesting one without describing the flaw. Include the affected commit, browser or Node version and a sanitized reproduction only in private. Never post a real key, database URI, cookie, player record, invite or unredacted log.

If a credential has been exposed, revoke or rotate it at its provider immediately. Check access logs, replace the deployed secret and review the affected history and published files. Follow [GitHub’s remediation guide](https://docs.github.com/en/code-security/tutorials/remediate-leaked-secrets/remediating-a-leaked-secret).

## Keep secrets out of the browser

- Keep local settings in ignored `.env` and `.env.radio` files. On Unix restrict each to the account that runs the game with `chmod 600`. Only blank placeholders belong in [.env.example](.env.example).
- Keep database credentials on the server. Store the radio key locally and its digest in the Worker secret store. Check the HTTPS destination before approving a [radio change](RADIO.md#for-the-game-owner).
- [Vite exposes client environment variables](https://vite.dev/guide/env-and-mode). Treat every `VITE_` setting as public. Restrict browser map keys by API and allowed website origin. Leave optional keys blank for public examples.
- Treat everything in `public/` as public. Check JPEG comments, EXIF, GPS, authorship and local filenames before preparing the asset lock. Keep private inputs, model weights, survey caches and review captures outside that directory.
- Keep the Vite server on loopback for development. Use trusted networks for device testing. Direct multiplayer establishes peer connections. Share room codes only with players you trust.

## Before pushing

Stage paths explicitly. Check both ignored paths and the actual staged content. [Git ignore rules](https://git-scm.com/docs/gitignore) do not remove previously tracked files.

```sh
git status --short
git diff --cached --stat
git diff --cached --check
npm run check:repo
npm run check:assets
npm audit
npm test
npm run build
npm run check:site
git status --short
```

The repository check reads blobs in the index. It rejects forced additions of ignored paths, unexpected file types, symlinks, binary data, populated environment templates and some credential formats. It does not replace manual review or a dedicated secret scanner. With [Gitleaks](https://github.com/gitleaks/gitleaks) installed, run these from the repository root before a release.

```sh
gitleaks git --staged --redact=100
gitleaks git --log-opts="--all" --redact=100
gitleaks dir dist --redact=100
```

Keep scan reports private. Review each finding locally and avoid broad exclusions. Build outputs belong in ignored `dist/` and `play/` directories. Publish only the intended deployment output through the host, never the project root, the Git directory or machine-local configuration.
