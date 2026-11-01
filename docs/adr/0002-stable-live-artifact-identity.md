# Stable identity for pinned live artifacts

Status: accepted (2026-11-01)

A pinned artifact ("Ressource épinglée") carries one locally assigned stable
identity, assigned at pin time and never derived from content, because the user's
preserved view state and anchored annotations are keyed to that identity in local
storage across refreshes and reopenings. Content-derived alternatives (hashes,
per-message identifiers) would change the identity whenever content changes and
would destroy preserved state on every refresh. Milestone 1 refresh re-reads the
source and promises no agent-driven update; making the identity agent-addressable
through new core/plugin contracts is a deferred Milestone 2 goal, and the refusal
rule ("an anonymous render never replaces a pinned resource") is only decidable
against a stable identifier. Once pins ship in user storage, re-keying the scheme
would mean migrating private local data with no backup guarantee, so the choice is
effectively irreversible and recorded here.
