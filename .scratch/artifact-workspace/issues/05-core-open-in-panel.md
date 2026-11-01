# 05: Commande générique du cœur — ouvrir un rendu en ligne dans un panneau

**Milestone:** 2 — différé, non bloquant pour le jalon 1. Exige un contrat
nouveau dans le cœur ; à implémenter dans le dépôt du cœur selon ses règles.

**What to build:** Dans le cœur, une commande générique qui ouvre un rendu en
ligne auto-contenu de la conversation dans un panneau latéral, pour le garder
visible pendant que la conversation continue. La vue panneau affiche exactement
le même contenu dans les mêmes conditions d'isolement que le rendu en ligne
(bac opaque, réseau bloqué, ressources externes et relatives non chargées) ;
la provenance reste accessible pour revenir à la conversation ; les pages
interactives périmées restent inertes. La commande est générique : utilisable
par toute surface de l'hôte, sans dépendance à la galerie.

**Blocked by:** None (can start immediately, une fois le jalon 2 ouvert).

**Status:** ready-for-agent

- [ ] Depuis un rendu en ligne, la commande ouvre le même contenu dans un
      panneau latéral, sans reconstruction différente du document.
- [ ] Invariant de sécurité : l'isolement du rendu en panneau est identique à
      celui du rendu en ligne — bac opaque, réseau bloqué, ressources externes
      et relatives non chargées (test de refus : une ressource externe n'est
      pas chargée en panneau).
- [ ] Invariant de sécurité : une page interactive périmée (réponse déjà
      expirée) reste lisible mais aucune soumission n'est possible dans le
      panneau (test de refus).
- [ ] La provenance (conversation source) reste joignable depuis la vue
      panneau, et le retour à la conversation fonctionne.
- [ ] Tout runtime sans panneau latéral rapporte une indisponibilité
      explicite.
- [ ] Couverture : contrats cœur/SDK et tests de l'adaptateur de bureau ;
      vérification manuelle sur macOS (ouverture, isolement, retour).
