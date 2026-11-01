# 01: Git Flow + SemVer pour le dépôt de la galerie

**Milestone:** 1 — requis pour la version fonctionnelle (discipline de version).

**What to build:** Une discipline de branches et de version formalisée dans le
dépôt, appliquée au travail de l'espace de travail des artefacts : branche
principale toujours publiable, branche d'intégration, une branche par billet,
branche de release pour l'étiquetage ; SemVer stricte et version déclarée en un
point unique. Livré avec une simulation de publication (dry-run) qui vérifie
l'incrément de version, le journal et l'étiquette sans rien publier nulle part.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] Le modèle de branches est documenté : branche principale stable, branche
      d'intégration, une branche par billet, branche de release pour publier.
- [ ] La politique SemVer est documentée : majeure en cas de rupture de contrat
      ou de comportement, mineure par fonctionnalité, corrective par correctif.
- [ ] La version est déclarée à un seul endroit et reportée partout où une
      version est requise ; l'épinglage par étiquette reste possible.
- [ ] Une simulation de publication complète (incrément, journal, étiquette)
      s'exécute avec succès depuis une branche de release, sans publication, sans
      poussée publique et sans modification de configuration de distribution.
- [ ] La simulation laisse le dépôt dans son état antérieur après nettoyage et
      est reproductible par une commande documentée, utilisable comme contrôle
      avant toute future publication.
