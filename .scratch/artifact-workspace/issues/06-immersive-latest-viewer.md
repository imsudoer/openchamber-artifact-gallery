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

**Status:** done (2026-11-01, jalon 1 clos ; hôte réel non vérifié, voir clôture)

- [x] Le visualiseur s'ouvre en plein écran depuis une carte et depuis la vue
      détaillée, et se referme en restituant exactement le contexte antérieur.
- [x] La « dernière version » par ressource est résolue à l'ouverture : chemin
      normalisé pour les fichiers, titre exact dans la portée pour les pages
      immuables, aucun regroupement des pièces jointes ; date et provenance visibles.
- [x] Les filtres « dernière version » fonctionnent par type de ressource, par
      projet et en global, et se combinent avec la portée en cours.
- [x] L'état du visualiseur persiste localement (périmètre de l'instance) :
      filtres, mode d'affichage et préférences reviennent aux réouvertures.
- [x] Une source indisponible est affichée comme telle, distincte d'un contenu
      valide ; aucune donnée d'aperçu périmée ne se substitue à l'original
      (test de refus).
- [x] Les bornes de chargement existantes (lectures concurrentes limitées,
      vignettes actives bornées, déchargement hors écran) restent respectées
      dans le visualiseur.
- [x] Navigation clavier complète, réduction de mouvement respectée, libellés
      français/anglais complets, icônes et menus conformes au billet 04.
- [x] Couverture : contrats service/domaine (résolution de dernière version,
      persistance) et vrai navigateur avec hôte synthétique (ouverture,
      filtres, persistance, états indisponibles).

**Implémentation (2026-11-01) :** visualiseur livré en extension seule, sans
modification du cœur ni du SDK, sans annotations ni épinglage. La boîte de
dialogue existante est promue en plein panneau ; elle s'ouvre depuis le menu
d'une carte ou de la vue détaillée et restaure le déclencheur ou la vue
détaillée au retour. La résolution « dernière version » est un domaine pur
(`src/latest.ts`) branché sur le paramètre existant `latest=0|1` de `/index` :
regroupement des fichiers par chemin normalisé, des `render.page` par titre
exact normalisé dans la portée, pièces jointes jamais regroupées. Les filtres
(type, Session/Projet/Tout, dernière version) et l'état du visualiseur
persistent dans `viewer-state` au périmètre de l'instance. Une source
indisponible remplace le contenu par un état explicite, sans réutiliser les
octets d'un aperçu antérieur. Le bac d'aperçu, la limite de deux lectures et le
déchargement des vignettes restent inchangés.

Vérifié par `bun test` (39 tests, 246 assertions), `bun run build`,
`bun run docs:build`, la suite navigateur compilée avec hôte synthétique
(ouverture carte/détail, résolution de dernière version par portée, filtres
type/dernière version, persistance après rechargement, source indisponible sans
image périmée, restitution du focus, réduction de mouvement, fenêtre étroite,
actions de copie du billet 02), `test/benchmark.ts` (24 cartes, 6 iframes
actives, index initial 9 174 octets, index inchangé 376 octets) et
`test/site.ts` (23 pages, 390/1440 px). Captures publiques non modifiées : le
visualiseur n'apparaît pas dans les captures existantes et aucun changement de
comportement ne les exige. Limites : résolution ciblée par `q` et première page
de 24 lignes (commentaire `shortcut:`), pagination du visualiseur à 24 lignes
par page, pas de vérification visuelle sur l'hôte réel, ni Safari, Firefox ou
mobile.

**Revue visuelle (cycle 1) :** pagination du visualiseur déplacée dans un pied
pleine largeur, sans retour à la ligne ni débordement, visible aussi à 360 px ;
« Dernière version » sélectionnée avec le ton `--oc-selection` des onglets de
portée et un liseré `--oc-primary` (contraste ≥ 4,5:1, état au repos sans fond) ;
source indisponible dans une tuile `--oc-error-text` avec l'icône SVG `alert` et
le rôle `alert`. L'origine `render.page` est désormais mappée vers « Page rendue »
/ « Rendered page » dans le panneau, en français comme en anglais. Assertions
navigateur ajoutées pour le débordement (1440/760/360 px, clair et sombre), l'état
pressé et le traitement d'erreur.

**Clôture du jalon (2026-11-01, intégration `86da2af`) :** revue visuelle finale
PASS après correctifs (pagination une ligne, état pressé visible, tuile d'erreur,
pager visible à 360 px). État final vérifié sur l'arbre d'intégration :
`bun test src/` (57 tests, 345 assertions), build, docs, suite navigateur
complète avec clics pointeur réels à 360 px, benchmark, site et paquet.
Limites explicites maintenues : pas de vérification sur l'hôte OpenChamber réel
(jetons du fixture dans la revue visuelle), ni Safari, Firefox ou mobile ;
pagination du visualiseur à 24 lignes par page (commentaire `shortcut:`).
