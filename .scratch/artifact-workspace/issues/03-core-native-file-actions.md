# 03: Actions natives génériques du cœur — révéler, ouvrir, ouvrir avec

**Milestone:** 2 — différé, non bloquant pour le jalon 1. Exige des contrats
nouveaux dans le cœur ; à implémenter dans le dépôt du cœur selon ses règles.

**What to build:** Dans le cœur OpenChamber, des actions fichiers natives
génériques, indépendantes du runtime : révéler le fichier dans le gestionnaire
de fichiers (Finder sur macOS), l'ouvrir avec son application par défaut, ou
l'ouvrir avec une application choisie via le sélecteur natif. Les contrats
définissent des résultats explicites pour chaque cas — succès, runtime sans
capacité, chemin refusé — jamais de silence. L'adaptateur de bureau les
implémente pour macOS en premier ; les autres runtimes rapportent une
indisponibilité exploitable. Seuls des chemins vérifiés, résolus depuis des
sources de session, sont éligibles ; la validation a lieu dans la couche
privilégiée.

**Blocked by:** None (can start immediately, une fois le jalon 2 ouvert).

**Status:** ready-for-agent

- [ ] Le contrat générique expose les trois actions avec des résultats
      explicites : succès, runtime sans capacité, chemin refusé ; jamais
      d'échec muet.
- [ ] Sur macOS (adaptateur de bureau), révéler sélectionne le fichier dans le
      Finder ; ouvrir lance l'application par défaut ; ouvrir avec présente
      le sélecteur natif d'applications.
- [ ] Tout runtime sans capacité native rapporte une indisponibilité
      exploitable par l'interface, qui masque ou désactive l'action avec
      raison.
- [ ] Invariant de sécurité : seuls des chemins résolus depuis des sources de
      session vérifiées sont actionnables ; un chemin arbitraire, hors périmètre
      ou non résolu est refusé avant tout appel natif (test de refus).
- [ ] Invariant de sécurité : le contenu invité (pages, panneaux d'extension)
      ne peut pas invoquer ces actions ; l'appel n'existe que côté hôte
      privilégié (test de refus).
- [ ] Aucune chaîne de commande n'est formée à partir d'un chemin ; les appels
      natifs utilisent les interfaces structurées du système.
- [ ] Couverture : contrats cœur/SDK et tests de l'adaptateur de bureau, y
      compris les refus.
- [ ] Une liste de contrôle de QA manuelle macOS (révélation, ouverture par
      défaut, sélecteur) est écrite et exécutée, avec résultat consigné.
