# 04: Menus concis, icônes SVG et accessibilité

**Milestone:** 1 — requis pour la version fonctionnelle (extension seule).

**What to build:** La couche de présentation des actions d'artefact de la
galerie : menus concis où les actions principales restent visibles et les
actions secondaires regroupées dans un unique menu de débordement ; icônes SVG
en ligne au trait, héritant du thème de l'hôte en clair et en sombre ;
animation discrète qui se neutralise quand la réduction de mouvement est
active ; parcours clavier complet avec focus visible et noms accessibles ;
annonces des résultats (succès, échec, indisponibilité) au lecteur d'écran ;
parité française/anglaise complète des nouveaux libellés.

**Blocked by:** 02 (Copie et téléchargement adaptatifs au type d'artefact).

**Status:** ready-for-agent

- [ ] Chaque action d'artefact est atteignable au clavier, avec focus visible,
      nom accessible et ordre de tabulation cohérent.
- [ ] Les menus restent concis : actions principales visibles, actions
      secondaires dans un seul menu de débordement ; aucune liste exhaustive.
- [ ] Les icônes sont des SVG en ligne dont le trait suit les couleurs du
      thème de l'hôte, en clair comme en sombre, sans image tramée ni emoji.
- [ ] Avec la réduction de mouvement active, aucune animation ne joue (ou se
      réduit à un changement instantané) ; par défaut, les transitions restent
      discrètes.
- [ ] Le succès, l'échec et l'indisponibilité des actions sont annoncés au
      lecteur d'écran.
- [ ] Tous les nouveaux libellés existent en français et en anglais et suivent
      la préférence de langue (automatique ou explicite) déjà en vigueur.
- [ ] Couverture en vrai navigateur avec hôte synthétique : thème clair/sombre,
      changement de locale, navigation clavier, réduction de mouvement et
      annonce des états.
