# 08: Du rendu en ligne vers la galerie

**Milestone:** 2 — différé, non bloquant pour le jalon 1. Exige la commande
d'ouverture en panneau (billet 05) et le visualiseur du jalon 1 (billet 06).

**What to build:** Le pont qui amène un rendu en ligne de la conversation vers
la galerie : depuis un rendu en ligne ou depuis sa vue panneau, ouvrir
l'artefact dans le visualiseur de la galerie, avec sa provenance (conversation
source, date) conservée. L'artefact entre dans l'index par les mécanismes de
scan existants (sources reconnues, rafraîchissement) — aucun canal
d'indexation parallèle. Aucun envoi automatique vers le modèle n'accompagne le
transfert.

**Blocked by:** 05 (Commande générique d'ouverture en panneau) et 06
(Visualiseur immersif persistant avec filtres « dernière version »).

**Status:** ready-for-agent

- [ ] Depuis un rendu en ligne, l'utilisateur peut ouvrir l'artefact dans le
      visualiseur de la galerie, directement et depuis la vue panneau.
- [ ] La provenance (conversation source, date) est visible dans le
      visualiseur après le transfert.
- [ ] L'artefact apparaît dans l'index de la galerie via le scan et le
      rafraîchissement existants ; le transfert manuel ne crée pas de doublon.
- [ ] Invariant de confiance (test de refus) : ni l'ouverture ni le transfert
      n'envoient de contenu au modèle ni n'injectent quoi que ce soit dans le
      contexte ; aucun message ni pièce jointe n'est créé sans geste explicite.
- [ ] Le contenu transféré garde les garanties d'isolement des aperçus de la
      galerie (bac opaque, réseau bloqué).
- [ ] Couverture : contrats cœur/SDK (commande) et vrai navigateur avec hôte
      synthétique (parcours complet rendu en ligne → panneau → visualiseur).
- [ ] Libellés français/anglais complets pour la commande et ses états.
