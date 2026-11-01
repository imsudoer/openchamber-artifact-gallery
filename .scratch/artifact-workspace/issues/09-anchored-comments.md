# 09: Annotations ancrées locales

**Milestone:** 1 — requis pour la version fonctionnelle (extension seule).

**What to build:** Dans le visualiseur, des annotations ajoutées manuellement
et ancrées à un point précis d'un artefact quand le type le permet, sinon
ancrées à l'artefact entier avec un libellé explicite (jamais d'ancrage
silencieusement approximatif) : création, édition, suppression, liste. Les
annotations persistent localement, au périmètre de l'instance, sans cloud.
Depuis une annotation, une action insère dans le brouillon courant une
référence (puce de provenance) pointant l'artefact et son ancre — sans jamais
envoyer. Cliquer la référence rouvre le visualiseur sur l'ancre. Aucun envoi
automatique vers le modèle, en aucun cas.

**Blocked by:** 06 (Visualiseur immersif persistant avec filtres « dernière
version »).

**Status:** ready-for-agent

- [ ] Ajouter, modifier et supprimer une annotation ancrée fonctionne dans le
      visualiseur ; la liste des annotations est visible et navigable.
- [ ] Quand un type ne permet pas un ancrage précis, l'annotation s'ancre à
      l'artefact entier et l'interface le libelle explicitement.
- [ ] Les annotations survivent à la fermeture et à la réouverture
      (persistance locale au périmètre de l'instance ; rien ne quitte la
      machine).
- [ ] L'insertion de référence ajoute une puce de provenance au brouillon de
      la conversation active, pointant l'artefact et l'ancre, sans contenu
      complet ni envoi ; l'hôte reste propriétaire du brouillon.
- [ ] Cliquer la référence rouvre le visualiseur sur l'artefact et son ancre.
- [ ] Invariant de sécurité (test de refus) : aucune annotation, nulle part
      dans le flux, ne déclenche l'envoi d'un message ni l'injection de contenu
      dans le contexte du modèle ; la référence ne part que si l'utilisateur
      envoie lui-même son brouillon.
- [ ] Une annotation sur une source devenue indisponible reste lisible et
      distincte d'un artefact valide.
- [ ] Accessibilité : création et liste atteignables au clavier, états annoncés
      au lecteur d'écran, réduction de mouvement respectée, libellés
      français/anglais complets.
- [ ] Couverture : contrats service/domaine (persistance, résolution d'ancre,
      liaison au brouillon) et vrai navigateur avec hôte synthétique (parcours
      complet, test de refus du non-envoi).
