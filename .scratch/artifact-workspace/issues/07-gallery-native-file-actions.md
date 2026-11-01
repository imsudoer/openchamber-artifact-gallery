# 07: Actions Finder / Ouvrir avec dans la galerie

**Milestone:** 2 — différé, non bloquant pour le jalon 1. Exige les contrats
nouveaux du cœur (billet 03) et la couche de présentation du jalon 1 (billet 04).

**What to build:** La galerie expose sur ses artefacts les actions natives du
cœur — révéler dans le Finder, ouvrir avec l'application par défaut, ouvrir
avec une application choisie — pour tout artefact dont le fichier source local
existe. Les artefacts sans fichier local (page rendue sans fichier) ou à
source indisponible masquent ces actions avec raison consultable. La galerie
consomme uniquement les contrats génériques du cœur ; elle n'implémente aucun
code natif propre. macOS d'abord.

**Blocked by:** 03 (Actions natives génériques du cœur) et 04 (Menus concis,
icônes SVG et accessibilité).

**Status:** ready-for-agent

- [ ] Révéler dans le Finder, ouvrir (application par défaut) et ouvrir avec
      (sélecteur) sont disponibles sur les artefacts éligibles, depuis la carte
      et la vue détaillée.
- [ ] Les artefacts sans fichier local ou à source indisponible n'affichent
      pas ces actions, avec la raison consultable.
- [ ] Les actions passent exclusivement par les contrats génériques du cœur ;
      aucune implémentation native propre à la galerie.
- [ ] Invariant de sécurité : le contenu de la galerie ne peut invoquer une
      action native que sur un artefact résolu depuis son index vérifié, jamais
      sur un chemin arbitraire fourni par la page (test de refus).
- [ ] Sur un hôte sans capacité native, les actions sont masquées avec raison
      (indisponibilité explicite du contrat).
- [ ] Une liste de contrôle de QA manuelle macOS (révélation, ouverture par
      défaut, sélecteur, artefacts inéligibles) est écrite et exécutée, avec
      résultat consigné.
- [ ] Libellés français/anglais, navigation clavier et icônes SVG conformes à
      la couche de présentation du billet 04.
