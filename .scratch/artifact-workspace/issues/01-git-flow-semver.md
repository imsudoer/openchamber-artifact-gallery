# 01: Git Flow + SemVer pour le dépôt de la galerie

**Milestone:** 1 — requis pour la version fonctionnelle (discipline de version).

**What to build:** Une discipline de branches et de version formalisée dans le
dépôt, appliquée au travail de l'espace de travail des artefacts : branche
principale toujours publiable, branche d'intégration, une branche par billet,
branche de release pour l'étiquetage ; SemVer stricte et version déclarée en un
point unique. Livré avec une simulation de publication (dry-run) qui vérifie
l'incrément de version, le journal et l'étiquette sans rien publier nulle part.

**Blocked by:** None (can start immediately).

**Status:** done

- [x] Le modèle de branches est documenté : branche principale stable, branche
      d'intégration, une branche par billet, branche de release pour publier.
- [x] La politique SemVer est documentée : majeure en cas de rupture de contrat
      ou de comportement, mineure par fonctionnalité, corrective par correctif.
- [x] La version est déclarée à un seul endroit et reportée partout où une
      version est requise ; l'épinglage par étiquette reste possible.
- [x] Une simulation de publication complète (incrément, journal, étiquette)
      s'exécute avec succès depuis une branche de release, sans publication, sans
      poussée publique et sans modification de configuration de distribution.
- [x] La simulation laisse le dépôt dans son état antérieur après nettoyage et
      est reproductible par une commande documentée, utilisable comme contrôle
      avant toute future publication.

## Vérification (2026-11-01)

- `bun test src/` — 26 tests passent.
- `bun test/release.ts` — règles d'incrément, journal, dry-run sur une branche de
  release isolée et contrat des workflows passent.
- `bun run release:dry-run --check` — passe ; aucune écriture, aucun tag.
- `bun run build` puis `git diff --exit-code -- panel/main.js service/main.js` —
  les bundles restent frais.
- `bun run docs:build` — passe ; `docs/specs/**` est absent de `dist`.
- `bun run package` puis `bun test/package.ts` — passe.

`package.json` est la source unique de version ; `.release-please-manifest.json`
est un miroir d'état vérifié, le tag `vX.Y.Z` reste créé sur `main` et le
`CHANGELOG.md` doit contenir la section correspondante.

Non vérifié en conditions réelles : comportement GitHub de release-please, PAT
`RELEASE_PLEASE_TOKEN`, protection de `main`/`develop`, création réelle du tag et
de la release. Aucune poussée, aucun tag, aucune release, aucun réglage de dépôt
et aucun secret n'a été modifié.

**Réparation de revue (cycle 1, 2026-11-01) :** la section `revert` est ajoutée à
la configuration release-please et au générateur de journal, donc un revert seul
ouvre un correctif avec une section « Reverts » et ne peut plus produire une
section vide. La carte des sources et les commandes de contribution incluent
désormais `src/transfer.ts`, `src/latest.ts`, `src/pins.ts`, `src/annotations.ts`,
`bun test/release.ts`, `bun run release:dry-run --check` et `bun run docs:build`,
et le contrat de release vérifie ces présences. Les workflows de publication
réels restent l'automatisation approuvée pour les fusions humaines ultérieures ;
la vérification d'implémentation reste le dry-run, sans publication.

**Clôture du jalon (2026-11-01, intégration `86da2af`) :** la discipline a porté
tout le jalon 1 — branche d'intégration `feature/artifact-workspace`, une
branche par billet, fusions de revue. État final vérifié sur l'arbre d'intégration :
`bun test src/` (57 tests, 345 assertions), `bun run build`, `bun run docs:build`,
suite navigateur complète avec clics pointeur réels à 360 px, benchmark, site,
paquet, et `bun run release:dry-run --check` proposant la version 0.4.0 sans
écriture, tag ni publication. Limites maintenues : le comportement GitHub en
conditions réelles (release-please, PAT `RELEASE_PLEASE_TOKEN`, protection de
`main`/`develop`, création réelle du tag et de la release) reste non vérifié ;
constat avant publication : l'identité Git locale du dépôt porte une adresse
personnelle qui serait exposée dans les métadonnées de tout commit poussé — à
revoir avant toute publication réelle.
