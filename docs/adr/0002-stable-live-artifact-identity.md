# Stable identity for pinned live artifacts

Status: accepted (2026-11-01)

A pinned artifact ("Ressource épinglée") carries one locally assigned stable
identity, assigned at pin time and never derived from content. The pin references
the artifact identity; preserved pin/view state is keyed to the pin identity.
Anchored annotations are instead keyed to the artifact identity so they remain
visible in an unpinned viewer and survive unpin/re-pin without migration or hidden
user data. Content-derived pin alternatives (hashes, per-message identifiers)
would change whenever content changes and would destroy preserved view state on
every refresh. Milestone 1 refresh re-reads file-backed sources and re-resolves
immutable pages only as the newest render sharing the exact title in the selected
scope; it promises no agent-driven update. Making the pin identity
agent-addressable through new core/plugin contracts is a deferred Milestone 2
goal, and the refusal rule ("an anonymous render never replaces a pinned
resource") is only decidable against a stable identifier. Once pins ship in user
storage, re-keying the scheme would mean migrating private local data with no
backup guarantee, so the choice is effectively irreversible and recorded here.
