# Security policy

VITAL is a training aid for Army 68W medics. It supplements hands-on training and is not a clinical or official
record system. It still holds personal information (names, unit, training results), so we take reports seriously.

## Reporting a vulnerability

Please **do not open a public issue**. Use GitHub's private reporting instead:
**Security tab → Report a vulnerability** on this repository
(<https://github.com/michjt19/vital/security/advisories/new>).

Include what you found, how to reproduce it, and what an attacker could do with it. You will get an
acknowledgement within 7 days and a status update at least every 14 days until it is resolved.

Please do not access other people's data, degrade the service, or run automated scanners against the hosted site
or its Supabase backend. Testing against your own account and your own local build is welcome.

## Supported versions

Only the version currently deployed from `master` is supported.

## Scope

- The single-file app in `ict-sim-engine/engine` and its build
- Database schema, row-level security and functions in `supabase/`
- GitHub Actions workflows in `.github/workflows`

The security design and the current findings list are in [`SECURITY_AUDIT.md`](SECURITY_AUDIT.md).
