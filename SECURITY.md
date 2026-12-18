# Security

## Design

eva-dashboard has **no login for the page itself, by design**. Anyone who can reach it can see every machine listed in `services.yaml`, their metrics, and every service not marked `internal`. The optional admin login (`ADMIN_PASSWORD`) only hides internal services from visitors to keep the page tidy; it is not a security boundary, and over plain HTTP the password is not encrypted. Run it only on your home network or behind a VPN such as Tailscale, and never expose port 8088 to the internet.

The server only reads: it fetches Uptime Kuma's public status page and Glances' REST API, and changes neither.

## Supported versions

Only the latest release gets fixes. Update with `docker compose pull && docker compose up -d`.

## Reporting a vulnerability

Please report problems privately rather than in a public issue.

- If the repository's **Security** tab shows **Report a vulnerability**, use it to open a private security advisory.
- Otherwise, open an issue titled "Security contact request", without any details, and the maintainer will reply with a private way to send them.

Include the version, what an attacker can do, and steps to reproduce.
