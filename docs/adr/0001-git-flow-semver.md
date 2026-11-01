# Git Flow + SemVer for the gallery repository

Status: accepted (2026-11-01)

The gallery installs by repository URL and pinned tags (`#v0.3.0`), so its version
discipline is already a public contract. We adopt Git Flow — an always-releasable
main branch, an integration branch, one branch per ticket, and a release branch cut
for tagging — with strict SemVer (major on contract or behavior break, minor per
feature, patch per fix) and a single source of truth for the declared version. Once
artifact-workspace tickets branch off and users pin tags, switching conventions
would strand in-flight work and pinned installs, so the shape is recorded here.
Releases are validated by a dry-run only (ticket 01): no publication, no registry
push, no release-configuration change is approved.
