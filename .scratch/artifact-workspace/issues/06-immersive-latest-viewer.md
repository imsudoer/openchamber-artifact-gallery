# 06: Visualiseur immersif persistant avec filtres « dernière version »

**Milestone:** 1 — requis pour la version fonctionnelle (extension seule).

**What to build:** Dans la galerie, un visualiseur plein écran ouvert depuis une
carte ou la vue détaillée, qui affiche un artefact sans la contrainte des
cartes. Il résout à l'ouverture la dernière version de la ressource affichée,
avec sa date et sa provenance visibles, et propose des filtres « dernière
version » par type de ressource, au périmètre du projet et au périmètre global,
combinables avec la portée en cours. L'état du visualiseur (filtres choisis,
mode d'affichage, préférences) persiste localement entre les ouvertures. Les
bornes de chargement existantes s'appliquent sans régression.

**Blocked by:** 04 (Menus concis, icônes SVG et accessibilité).

**Status:** ready-for-agent

- [ ] Le visualiseur s'ouvre en plein écran depuis une carte et depuis la vue
      détaillée, et se referme en restituant exactement le contexte antérieur.
- [ ] La « dernière version » par ressource est résolue à l'ouverture : chemin
      normalisé pour les fichiers, titre exact dans la portée pour les pages
      immuables, aucun regroupement des pièces jointes ; date et provenance visibles.
- [ ] Les filtres « dernière version » fonctionnent par type de ressource, par
      projet et en global, et se combinent avec la portée en cours.
- [ ] L'état du visualiseur persiste localement (périmètre de l'instance) :
      filtres, mode d'affichage et préférences reviennent aux réouvertures.
- [ ] Une source indisponible est affichée comme telle, distincte d'un contenu
      valide ; aucune donnée d'aperçu périmée ne se substitue à l'original
      (test de refus).
- [ ] Les bornes de chargement existantes (lectures concurrentes limitées,
      vignettes actives bornées, déchargement hors écran) restent respectées
      dans le visualiseur.
- [ ] Navigation clavier complète, réduction de mouvement respectée, libellés
      français/anglais complets, icônes et menus conformes au billet 04.
- [ ] Couverture : contrats service/domaine (résolution de dernière version,
      persistance) et vrai navigateur avec hôte synthétique (ouverture,
      filtres, persistance, états indisponibles).
