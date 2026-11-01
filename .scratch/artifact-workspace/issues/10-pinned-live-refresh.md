# 10: Ressource épinglée avec rafraîchissement depuis la source

**Milestone:** 1 — requis pour la version fonctionnelle (extension seule).
La mise à jour explicite par l'agent est une capacité différée (jalon 2) :
ce billet ne la met pas en œuvre et ne la promet pas.

**What to build:** Épingler un artefact pour le garder en vue : l'épinglage lui
attribue une identité locale stable (décision ADR 0002) et la vue se
rafraîchit depuis sa source — à l'ouverture, à la demande, et périodiquement
tant qu'elle est visible, dans les bornes de chargement existantes. L'état de
vue (défilement, zoom) et les annotations ancrées sont préservés à travers un
rafraîchissement ; le remplacement de contenu est atomique (toujours
intégralement l'ancienne ou la nouvelle version) ; la date du dernier
rafraîchissement est visible ; une source indisponible est un état explicite ;
le rafraîchissement périodique est désactivable. Le rafraîchissement relit la
source : il ne reçoit rien de l'agent et n'exige aucun contrat nouveau du
cœur ni du SDK.

**Blocked by:** 06 (Visualiseur immersif persistant avec filtres « dernière
version »).

**Status:** ready-for-agent

- [ ] Épingler et dé-épingler un artefact fonctionne depuis la galerie et le
      visualiseur ; l'identité attribuée survit aux rafraîchissements et aux
      réouvertures.
- [ ] Le contenu se rafraîchit depuis la source à l'ouverture, à la demande et
      périodiquement quand la vue est visible ; le rafraîchissement est
      suspendu quand la vue est masquée ; les bornes de chargement existantes
      sont respectées.
- [ ] Le rafraîchissement périodique est désactivable par préférence locale ;
      la date du dernier rafraîchissement est visible.
- [ ] L'état de vue (défilement, zoom) et les annotations ancrées sont
      préservés à travers un rafraîchissement ; une ancre disparue reste stockée
      et est explicitement signalée introuvable ; le contenu affiché est toujours
      intégralement l'ancienne ou la nouvelle version (remplacement atomique).
- [ ] Une source devenue indisponible affiche un état explicite, distinct d'un
      contenu valide ; aucune donnée d'aperçu périmée ne se substitue à
      l'original (test de refus).
- [ ] Invariant (test de refus) : aucune mise à jour n'est reçue d'un canal
      autre que la relecture de la source ; aucun envoi au modèle ; aucune
      écriture hors de la machine.
- [ ] Les garanties d'isolement des aperçus s'appliquent sans changement (bac
      opaque, réseau bloqué).
- [ ] La mise à jour explicite par l'agent via de nouveaux contrats reste
      documentée comme capacité différée (jalon 2), non promise ici.
- [ ] Couverture : contrats service/domaine (identité stable, remplacement
      atomique, préservation vue/annotations, refus de source indisponible) et
      vrai navigateur avec hôte synthétique (épinglage, rafraîchissement borné,
      désactivation, états).
