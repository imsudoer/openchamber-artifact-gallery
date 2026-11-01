# Espace de travail des artefacts (Artifact Workspace) — Spécification

**Date :** 2026-11-01 · **Statut :** Jalon 1 implémenté et vérifié localement au
commit `86da2af` (2026-11-01) — pas déployé ni exécuté dans l'application
OpenChamber réelle, aucune poussée, étiquette ni publication ; le jalon 2 reste
différé.

**Base vérifiée :** dépôt de la galerie au commit `087b700` (version 0.3.0, publiée
2026-10-28 ; hôte OpenChamber 2.5.2 vérifié, lignes de session 2.5.3 testées) et
extraction locale du cœur OpenChamber (branche `standards/mcp-apps`, inspectée le
2026-11-01). Les affirmations datées ci-dessous ne valent qu'à cette base.

**Gabarit :** Ask Matt `to-spec` — Problem Statement, Solution, User Stories,
Implementation Decisions, Testing Decisions, Out of Scope, Further Notes.

**Vocabulaire :** voir `GLOSSARY.md`. Décisions difficiles à inverser :
`docs/adr/0001-git-flow-semver.md`, `docs/adr/0002-stable-live-artifact-identity.md`.

**Billets :** `.scratch/artifact-workspace/issues/` 01–10 (tranches verticales,
graphe de blocage approuvé au § Jalons).

## Convention de lecture

- **[Vérifié]** — comportement constaté à la base ci-dessus (documentation et
  vérifications du dépôt de la galerie, inspection du cœur de référence).
- **[Approuvé — Jalon 1]** — comportement planifié approuvé, réalisable avec les
  seules capacités existantes de l'extension et de l'hôte, sans aucune modification
  du cœur OpenChamber ni du SDK. Le jalon 1 constitue la version fonctionnelle
  d'aujourd'hui ; tous ses billets sont requis.
- **[Approuvé — Jalon 2]** — objectif d'origine conservé mais différé : dépend de
  contrats cœur/greffe nouveaux. Non bloquant pour le jalon 1 ; aucune existence
  actuelle n'est affirmée pour ces contrats.

## Problème (Problem Statement)

**[Vérifié]** La galerie retrouve les artefacts d'une conversation (pages rendues,
captures, images, documents), les prévisualise avec leur provenance et insère une
référence dans le brouillon courant. Mais l'artefact reste enfermé :

- Impossible d'en sortir le contenu : ni copie adaptée au type, ni téléchargement
  du fichier original. Pour réutiliser un livrable hors de la conversation,
  l'utilisateur doit le retrouver à la main dans son gestionnaire de fichiers.
- L'examen reste contraint aux cartes et à la vue détaillée : pas de vue plein
  écran, pas de filtre « dernière version » par type, projet ou global, pas de
  préférences de vue persistantes.
- Le retour sur un artefact s'écrit en prose : pas d'annotation ancrée à un point
  précis, réutilisable comme référence dans le brouillon.
- Les livrables vivants (tableaux de bord, rapports itérés) ne se suivent pas :
  pas d'artefact épinglé qui se rafraîchit depuis sa source en préservant la vue
  et les annotations de l'utilisateur.
- La discipline de branches et de version du dépôt n'est pas formalisée, alors que
  l'installation par URL et l'épinglage d'étiquette (`#v0.3.0`) en dépendent déjà.

Les actions natives du système de fichiers (révéler dans le Finder, ouvrir avec
l'application par défaut ou choisie) et l'ouverture d'un rendu en ligne dans un
panneau font partie des objectifs approuvés, mais elles exigent des contrats
nouveaux dans le cœur : elles sont donc reportées au jalon 2.

## Solution (Solution)

**[Approuvé — Jalon 1]** La version fonctionnelle d'aujourd'hui, extension seule :

- Copie et téléchargement adaptatifs au type, sur l'original relu à la source.
- Visualiseur immersif persistant avec filtres « dernière version » par type de
  ressource, projet et global.
- Annotations ancrées locales, ajout manuel, référence vers le brouillon courant,
  jamais d'envoi automatique.
- Ressource épinglée à identité locale stable, rafraîchie depuis sa source
  (à l'ouverture, à la demande, périodiquement si visible), vue et annotations
  préservées.
- Présentation : thème de l'hôte, menus concis, icônes SVG, animation discrète
  consciente de la réduction de mouvement, français et anglais.
- Git Flow + SemVer pour le dépôt, validés par une simulation de publication
  (dry-run), sans publication réelle.

**[Approuvé — Jalon 2]** Objectifs d'origine conservés, différés, non bloquants :

- Actions natives génériques du cœur (révéler, ouvrir, ouvrir avec), macOS
  d'abord, puis exposition dans la galerie.
- Commande générique d'ouverture d'un rendu en ligne dans un panneau latéral.
- Pont du rendu en ligne vers la galerie.
- Mise à jour explicite d'une ressource épinglée par l'agent via de nouveaux
  contrats, avec refus de tout remplacement par un rendu anonyme.

## Récits utilisateur (User Stories)

Récits numérotés, groupés par capacité ; chaque groupe porte son jalon.

### Copie et téléchargement (billet 02 — Jalon 1)

1. En tant qu'utilisateur de la galerie, je veux copier un artefact dans un
   format adapté à son type (source HTML pour une page, texte pour un tableau,
   chemin local ou référence de provenance pour une image ou un document), afin
   de le réutiliser directement sans conversion manuelle.
2. En tant qu'utilisateur, je veux télécharger l'artefact original via le
   mécanisme d'enregistrement de l'hôte (service local authentifié vers
   `~/Downloads`, création exclusive), afin d'obtenir le vrai fichier plutôt
   qu'une capture de l'aperçu.
3. En tant qu'utilisateur, je veux que le nom de fichier proposé reprenne le
   titre ou le nom d'origine de l'artefact, afin de ne pas avoir à le renommer.
4. En tant qu'utilisateur, je veux un état explicite quand la source est
   indisponible (fichier supprimé, déplacé ou illisible), afin de ne jamais
   copier ni télécharger un contenu partiel en croyant récupérer l'original.
5. En tant qu'utilisateur, je veux que les types non textuels (PDF,
   bureautique) proposent la copie du chemin ou de la référence plutôt qu'une
   promesse de copie du contenu, afin que chaque action affichée soit réellement
   possible.
6. En tant qu'utilisateur soucieux de confidentialité, je veux que les copies de
   contenu ou de chemin et le fichier téléchargé ne contiennent que le contenu
   de l'artefact (ou son chemin), afin qu'aucune métadonnée privée de l'index ne
   quitte ma machine sans mon geste ; la copie explicite d'une référence de
   provenance reste un choix distinct et borné.

### Présentation, icônes et accessibilité (billet 04 — Jalon 1)

7. En tant qu'utilisateur, je veux des menus concis où les actions principales
   restent visibles et les secondaires regroupées, afin de ne pas parcourir des
   listes interminables.
8. En tant qu'utilisateur, je veux des icônes SVG au trait qui suivent le thème
   de l'hôte, afin de garder une interface cohérente en clair comme en sombre.
9. En tant qu'utilisateur naviguant au clavier, je veux atteindre chaque action
   par tabulation, avec un focus visible et un nom accessible, afin d'utiliser
   la galerie sans souris.
10. En tant qu'utilisateur ayant activé la réduction des animations, je veux
    une animation neutre ou absente, afin d'éviter tout effet visuel superflu.
11. En tant qu'utilisateur de lecteur d'écran, je veux que le résultat des
    actions (succès, échec, indisponibilité) soit annoncé, afin de connaître
    l'issue sans voir l'écran.
12. En tant qu'utilisateur francophone ou anglophone, je veux chaque nouveau
    libellé dans les deux langues, afin de garder la parité FR/EN existante.

### Visualiseur immersif (billet 06 — Jalon 1)

13. En tant qu'utilisateur, je veux ouvrir un artefact en plein écran depuis une
    carte ou la vue détaillée, afin de l'examiner sans la contrainte des cartes.
14. En tant qu'utilisateur, je veux filtrer les « dernières versions » par type
    de ressource, afin de voir le plus récent de chaque page, image ou document.
15. En tant qu'utilisateur, je veux le même filtre au périmètre du projet ou en
    global, afin de comparer les derniers livrables d'un espace ou de tous mes
    espaces.
16. En tant qu'utilisateur, je veux que la dernière version soit résolue à
    l'ouverture, avec sa date et sa provenance visibles, afin de savoir ce que
    je regarde.
17. En tant qu'utilisateur, je veux que l'état du visualiseur (filtres, mode,
    préférences) persiste localement d'une ouverture à l'autre, afin de
    retrouver mon contexte.
18. En tant qu'utilisateur, je veux refermer le visualiseur et retrouver
    exactement le contexte antérieur, afin d'enchaîner sans friction.
19. En tant qu'utilisateur, je veux que les bornes de chargement existantes
    s'appliquent au visualiseur, afin d'éviter toute régression de mémoire.

### Annotations ancrées (billet 09 — Jalon 1)

20. En tant qu'utilisateur, je veux ajouter une annotation ancrée à un point
    précis d'un artefact dans le visualiseur, afin d'indiquer exactement ce que
    je commente.
21. En tant qu'utilisateur, je veux modifier et supprimer mes annotations et
    voir leur liste, afin de gérer mon retour.
22. En tant qu'utilisateur, je veux que mes annotations persistent localement
    entre les ouvertures, afin de constituer un retour durable.
23. En tant qu'utilisateur, je veux insérer depuis une annotation une référence
    vers le brouillon courant (puce de provenance pointant l'artefact et
    l'ancre), afin de faire traiter mon retour dans la conversation.
24. En tant qu'utilisateur, je veux que cliquer cette référence rouvre le
    visualiseur sur l'ancre, afin de retrouver le contexte instantanément.
25. En tant qu'utilisateur, je veux qu'aucune annotation ne parte jamais sans
    mon geste explicite, afin qu'aucun contenu ne soit envoyé au modèle à mon
    insu.

### Ressource épinglée et rafraîchissement (billet 10 — Jalon 1)

26. En tant qu'utilisateur, je veux épingler un artefact pour le garder en vue,
    afin de le suivre sans le rechercher à chaque fois.
27. En tant qu'utilisateur, je veux que la ressource épinglée se rafraîchisse
    depuis sa source (à l'ouverture, à la demande, périodiquement quand elle
    est visible), afin de lire la dernière version disponible sans attendre
    une action de l'agent.
28. En tant qu'utilisateur, je veux que mon état de vue (défilement, zoom) et
    mes annotations survivent à un rafraîchissement, afin de ne pas perdre ma
    lecture.
29. En tant qu'utilisateur, je veux un indicateur de rafraîchissement (date) et
    un état explicite quand la source devient indisponible, afin de toujours
    savoir ce que je regarde.
30. En tant qu'utilisateur, je veux que le rafraîchissement soit suspendu
    quand la vue est masquée et désactivable, afin de maîtriser l'activité de
    l'extension.

### Discipline de version (billet 01 — Jalon 1)

31. En tant que mainteneur, je veux un modèle de branches documenté (branche
    principale toujours publiable, branche d'intégration, une branche par
    billet, branche de release), afin de garder la publication mécanique et
    prévisible.
32. En tant que mainteneur, je veux une SemVer stricte (majeure si rupture de
    contrat ou de comportement, mineure par fonctionnalité, corrective par
    correctif), afin que les installations par URL puissent épingler une
    version en confiance.
33. En tant que mainteneur, je veux une simulation de publication (dry-run)
    qui vérifie l'incrément de version, le journal et l'étiquette sans rien
    publier, afin de valider la mécanique sans effet externe.
34. En tant que contributeur, je veux la politique écrite dans le dépôt, afin
    d'appliquer la même discipline sans la réinventer.

### Actions natives du système de fichiers (billets 03 et 07 — Jalon 2, différé)

35. En tant qu'utilisateur macOS, je veux révéler le fichier d'un artefact dans
    le Finder, afin de le localiser instantanément.
36. En tant qu'utilisateur macOS, je veux ouvrir un artefact avec son
    application par défaut, afin de le manipuler dans l'outil adéquat.
37. En tant qu'utilisateur macOS, je veux choisir l'application d'ouverture
    via le sélecteur natif, afin de contrôler quel outil s'ouvre.
38. En tant qu'utilisateur, je veux que seuls des chemins vérifiés, résolus de
    sources de session, soient actionnables, afin qu'aucun contenu invité ne
    puisse faire ouvrir un fichier arbitraire.
39. En tant qu'utilisateur sur un hôte sans capacité native, je veux une
    indisponibilité explicite plutôt qu'un bouton muet, afin de comprendre ce
    que mon hôte peut faire.
40. En tant qu'utilisateur de la galerie, je veux retrouver ces actions natives
    sur les artefacts éligibles (fichier local existant), afin d'agir sans
    quitter la galerie.

### Ouverture d'un rendu en ligne dans un panneau (billet 05 — Jalon 2, différé)

41. En tant qu'utilisateur devant un rendu en ligne, je veux l'ouvrir dans un
    panneau latéral, afin de le garder sous les yeux en poursuivant la
    conversation.
42. En tant qu'utilisateur, je veux que la vue panneau conserve exactement
    l'isolement du rendu en ligne (bac opaque, réseau bloqué), afin que
    l'ouverture n'élargisse aucun accès.
43. En tant qu'utilisateur, je veux revenir du panneau à la conversation
    d'origine, afin de ne pas perdre le fil.
44. En tant qu'utilisateur, je veux qu'une page interactive périmée reste
    inerte dans le panneau, afin de ne pas déclencher d'anciennes actions.

### Pont vers la galerie (billet 08 — Jalon 2, différé)

45. En tant qu'utilisateur, je veux envoyer un rendu en ligne vers le
    visualiseur de la galerie, directement ou depuis sa vue panneau, afin de le
    retrouver avec ses pairs.
46. En tant qu'utilisateur, je veux que la provenance (conversation source,
    date) survive à ce transfert, afin de tracer l'origine de l'artefact.

### Mise à jour explicite par l'agent (partie différée du billet 10 — Jalon 2)

47. En tant qu'agent, je veux mettre à jour explicitement une ressource
    épinglée via une identité stable exposée par de nouveaux contrats, afin
    que la vue de l'utilisateur montre la version que j'ai publiée.
48. En tant qu'utilisateur, je veux qu'un rendu anonyme ne remplace jamais une
    ressource épinglée, afin qu'aucune mise à jour implicite ne me surprenne.
49. En tant qu'utilisateur, je veux que ce transfert et cette mise à jour
    n'envoient jamais rien au modèle sans mon geste, afin que mon contexte
    reste sous mon contrôle.

## Décisions d'implémentation (Implementation Decisions)

1. **Jalon 1 sans modification du cœur ni du SDK.** Tout ce qui est livré au
   jalon 1 s'appuie exclusivement sur des capacités **[Vérifié]** de
   l'extension et de l'hôte : service local authentifié relisant les sources à
   la demande ; pont d'attachement natif insérant une puce de provenance sans
   envoi ; stockage natif par instance pour les préférences persistantes ;
   thème et locale transmis par l'hôte ; rafraîchissement périodique borné des
   sessions visibles. Si un élément du jalon 1 s'avérait exiger un contrat
   nouveau, il serait réaffecté au jalon 2 plutôt que contourné : la version
   fonctionnelle d'aujourd'hui n'attend rien du cœur.
2. **Copie et téléchargement adaptatifs au type [Jalon 1].** L'action relit
   l'original depuis sa source au moment du geste (même modèle de fraîcheur que
   les aperçus **[Vérifié]** : chaque aperçu revérifie la source). Le
   presse-papiers reçoit le contenu textuel quand le type le permet (source HTML
   pour une page, texte pour Markdown/texte/CSV), sinon le chemin local ; une
   pièce jointe sans chemin copie, sur un geste explicite **Copier la
   référence**, la même référence de provenance bornée que l'ajout au brouillon,
   jamais son contenu. Le téléchargement enregistre l'original via le service
   local authentifié de l'hôte vers `~/Downloads` (création exclusive, nom sûr),
   avec un nom repris de l'artefact ; ce mécanisme extension seule est approuvé
   parce que le cadre invité sandboxé n'autorise pas le téléchargement Blob.
   Une source indisponible produit un refus explicite ; les octets d'aperçu
   temporaires ne servent jamais de substitut. Les copies de contenu ou de chemin
   et le fichier téléchargé ne contiennent aucune métadonnée de l'index ; seule la
   copie explicite de référence porte la provenance bornée. Un refus de
   l'environnement (par exemple presse-papiers non accordé) s'affiche comme un
   échec explicite, jamais comme un silence.
3. **Visualiseur immersif et filtres « dernière version » [Jalon 1].** Le
   visualiseur s'ouvre en plein écran depuis une carte ou la vue détaillée et
   se referme en restituant le contexte antérieur. Il résout à l'ouverture la
   dernière version par ressource, avec date et provenance visibles. Pour un
   fichier, la ressource est son chemin normalisé ; pour une page immutable, la
   « dernière version » signifie uniquement le rendu le plus récent portant le
   même titre exact dans la portée ; les pièces jointes ne sont pas regroupées.
   Les filtres se combinent par type de ressource, par projet et en global, avec
   la portée en cours. L'état (filtres, mode, préférences)
   persiste dans le stockage de l'extension au périmètre de l'instance. Les
   bornes de chargement existantes (lectures concurrentes limitées, vignettes
   actives bornées, déchargement hors écran **[Vérifié]**) s'appliquent sans
   régression.
4. **Annotations ancrées [Jalon 1].** Stockage local au périmètre de
   l'instance ; ancrage à un point de l'artefact quand le type le permet, sinon
   ancrage à l'artefact entier explicitement libellé (jamais d'ancrage
   silencieusement approximatif). Ajout, édition et suppression manuels ;
   liste visible. L'insertion de référence vers le brouillon réutilise le pont
   d'attachement existant **[Vérifié : puce de provenance sans envoi ; l'hôte
   reste propriétaire de chaque brouillon]**. Aucun envoi automatique, en
   aucun cas.
5. **Ressource épinglée : rafraîchissement depuis la source [Jalon 1].**
   L'épinglage attribue une identité locale stable (ADR 0002) et la vue se
   rafraîchit depuis sa source : à l'ouverture, à la demande, et
   périodiquement tant qu'elle est visible, dans les bornes existantes. La
   résolution réutilise l'identité « dernière version » : un fichier suit la
   représentation la plus récente de son chemin normalisé dans la portée de
   l'épingle ; une page immutable est re-résolue par titre exact dans cette
   portée. L'ancrage de session ou de projet empêche un artefact de même titre ou
   de même chemin dans une autre portée d'être pris pour l'épingle. Une ancre
   disparue dans la nouvelle version reste stockée et est explicitement signalée
   comme introuvable ; suspendu quand masquée ; désactivable par préférence.
   L'état de vue (défilement, zoom) et les annotations sont préservés à travers un
   rafraîchissement, y compris le défilement d'un document texte sans cadre ; le
   remplacement de contenu est atomique (toujours intégralement l'ancienne ou la
   nouvelle version). Une source indisponible est un état explicite. **Non promis
   au jalon 1 :** toute mise à jour pilotée par l'agent — le rafraîchissement
   relit la source, il ne reçoit rien.
6. **Présentation [Jalon 1].** Menus concis (actions principales visibles,
   secondaires dans un unique débordement) ; icônes SVG en ligne héritant du
   thème ; animation discrète neutralisée sous réduction de mouvement ;
   parcours clavier complet avec annonces de résultats ; parité FR/EN des
   nouveaux libellés. **[Vérifié]** l'extension suit déjà les jetons de thème,
   les tailles sémantiques et la locale de l'hôte ; **[Vérifié]** le SDK 2.5.2
   ne transmet ni échelle d'interface ni espacement personnalisé — cette limite
   reste documentée, sans parité prétendue.
7. **Git Flow + SemVer [Jalon 1, ADR 0001].** Branche principale toujours
   publiable, branche d'intégration, une branche par billet, branche de release
   pour l'étiquetage ; SemVer stricte ; version déclarée en un point unique. Les
   workflows de publication réels sont l'automatisation approuvée pour les
   fusions humaines ultérieures ; la vérification d'implémentation reste une
   simulation (dry-run) — aucune publication, aucune poussée publique, aucun
   changement de configuration de distribution n'est exécuté ici. Un revert seul
   ouvre un correctif avec une section « Reverts », jamais une section vide.
8. **Actions natives génériques du cœur, macOS d'abord [Jalon 2, différé].**
   Révéler, ouvrir et ouvrir avec seront des contrats indépendants du runtime,
   implémentés d'abord par l'adaptateur de bureau pour macOS ; les autres
   runtimes rapporteront une indisponibilité exploitable. La validation des
   chemins vivra dans la couche privilégiée : seuls des chemins résolus de
   sources de session vérifiées seront éligibles ; aucun appel natif ne sera
   formé par interpolation de chaîne. La galerie consommera ces contrats sans
   code natif propre.
9. **Commande générique d'ouverture en panneau [Jalon 2, différé].** Une
   commande du cœur ouvrira un rendu en ligne auto-contenu dans un panneau
   latéral, générique pour toute surface, avec l'isolement identique au rendu
   en ligne, la provenance joignable et les pages interactives périmées
   inertes.
10. **Pont en ligne → galerie [Jalon 2, différé].** Le pont réutilisera la
    commande d'ouverture en panneau et le visualiseur ; l'artefact entrera
    dans l'index par les sources reconnues et le scan existants
    **[Vérifié : scan à l'ouverture, rafraîchissement périodique]**, sans
    canal d'indexation parallèle ; aucun envoi au modèle.
11. **Mise à jour explicite par l'agent via identité stable [Jalan 2,
    différé].** L'identité stable du jalon 1 deviendra adressable par l'agent
    grâce à de nouveaux contrats cœur/greffe ; un rendu anonyme ne remplacera
    jamais une ressource épinglée ; vue et annotations resteront préservées.
    **[Vérifié]** ces contrats n'existent pas au 2026-11-01 ; ce document ne
    les affirme pas existants, il les approuve comme objectifs différés.
12. **Répartition multi-dépôts [Jalon 2].** Les billets qui touchent le cœur
    s'implémenteront dans l'extraction du cœur selon ses propres règles et
    autorisations ; la galerie n'en consommera que les contrats compatibles
    avec l'hôte. Aucun billet ne contient de chemin de fichier ni d'extrait de
    code : ils décrivent le comportement de bout en bout.

## Décisions de test (Testing Decisions)

1. **Qu'est-ce qu'un bon test ici.** Un test observe le comportement externe
   aux frontières contractuelles (entrées/sorties de contrat, refus, états
   d'indisponibilité), jamais les détails internes. Chaque invariant de
   sécurité a son test de refus : la preuve que l'action interdite est refusée,
   pas seulement que le chemin heureux fonctionne.
2. **Coutures du jalon 1 — toutes dans l'outillage existant de la galerie :**
   - contrats service/domaine (tests purs) : résolution « dernière version »,
     formes de stockage et persistance, identité d'épingle, résolution d'ancre,
     refus de source indisponible ;
   - vrai navigateur avec hôte synthétique : thème clair/sombre, changement de
     locale, navigation clavier, réduction de mouvement, menus, visualiseur,
     annotations, rafraîchissement borné ;
   - vérifications sur l'hôte réel local (pratique existante du dépôt) pour
     copie/téléchargement et rafraîchissement, sans publication ni données
     privées.
3. **Coutures du jalon 2 (différées) :** contrats cœur/SDK (sémantique
   d'indisponibilité par runtime, résultats d'erreur explicites) ; tests de
   l'adaptateur Electron (validation des chemins, refus) ; QA manuelle macOS
   des actions fichiers via une liste de contrôle consignée — ces actions ne
   peuvent pas être entièrement assertées de façon autonome.
4. **Simulation de publication (billet 01).** Dry-run uniquement : incrément
   de version, journal et étiquette vérifiés, rien publié, dépôt laissé en
   l'état après nettoyage.
5. **Précédents.** Suite existante de la galerie : tests service/domaine,
   vérifications navigateur compilées avec hôte synthétique, contrôles sur
   l'hôte réel documentés dans la référence technique, bornes de chargement
   assertées sur 1 000 références synthétiques. Pour le jalon 2 : suites de
   contrats et d'adaptateur du cœur.
6. **Limites maintenues.** Pas de qualification Safari, Firefox, mobile, VS
   Code ni hôte distant ; pas de plafond RAM/CPU total de processus ; la QA
   manuelle macOS (jalon 2) comblera la partie actions fichiers.

## Hors périmètre (Out of Scope)

Permanent, tous jalons :

- Dessin ou annotation à main levée sur les artefacts.
- Export PNG ou PDF des artefacts.
- Synchronisation cloud de quelque donnée que ce soit.
- Poussée publique (registre d'extensions), publication réelle, mise en
  production.
- Envoi automatique d'annotations, de références ou de contenu au modèle.
- Pièces jointes plein contenu et mentions inter-harnais (frontière existante
  maintenue).

Spécifique au jalon 1 (frontière du jalon) :

- Toute modification du cœur OpenChamber ou du SDK. Les actions natives
  (03, 07), l'ouverture en panneau (05), le pont en ligne → galerie (08) et la
  mise à jour explicite par l'agent (partie différée du billet 10) sont du
  jalon 2.
- Implémentation native Windows/Linux (contrats génériques seulement, au
  jalon 2, macOS d'abord).

## Notes complémentaires (Further Notes)

### Jalons et graphe de dépendances

- **Jalon 1 — version fonctionnelle d'aujourd'hui, extension seule. Billets
  requis :**
  - 01 Git Flow + SemVer — sans bloqueur ;
  - 02 Copie et téléchargement adaptatifs — sans bloqueur ;
  - 04 Menus, icônes, accessibilité — bloqué par 02 ;
  - 06 Visualiseur immersif persistant — bloqué par 04 ;
  - 09 Annotations ancrées — bloqué par 06 ;
  - 10 Ressource épinglée, rafraîchissement depuis la source — bloqué par 06.
  - **Front du jalon 1 :** 01 et 02 démarrent immédiatement ; puis 04 ; puis
    06 ; puis 09 et 10 en parallèle.
  - **Clôture (2026-11-01, `86da2af`) :** le jalon 1 est implémenté et vérifié
    localement au commit d'intégration `86da2af` — billets 01, 02, 04, 06, 09
    et 10 à l'état `done` (vérification locale uniquement : tests, build,
    navigateur avec hôte synthétique, revue visuelle ; sans déploiement réel
    ni publication). Le jalon 2 (billets 03, 05, 07, 08 et la partie différée
    du billet 10) reste différé, non bloquant.
- **Jalon 2 — différé, non bloquant, objectifs d'origine conservés :**
  - 03 Actions natives du cœur — sans bloqueur propre ;
  - 05 Ouverture en panneau — sans bloqueur propre ;
  - 07 Actions Finder / Ouvrir avec dans la galerie — bloqué par 03 et 04 ;
  - 08 Pont en ligne → galerie — bloqué par 05 et 06 ;
  - partie différée du billet 10 : mise à jour explicite par l'agent via
    contrats nouveaux — bloquée par 06 et par les contrats du jalon 2.
- Les billets 07 et 08 du jalon 2 dépendent aussi de billets du jalon 1 (04,
  06), ce qui séquence le jalon 2 naturellement après le jalon 1, sans
  nouveau bord.

### Invariants de sécurité transversaux (tests de refus requis)

1. Les actions natives (jalon 2) n'acceptent que des chemins vérifiés issus de
   sources de session ; tout autre chemin est refusé avant tout appel natif.
2. Le contenu invité (panneau, rendu, page d'extension) ne peut jamais
   déclencher une action native ni fournir un chemin arbitraire.
3. Les aperçus restent dans un bac opaque sans réseau ; les pages interactives
   périmées ne se soumettent pas.
4. Les annotations et les références ne partent jamais sans geste explicite ;
   aucune injection automatique dans le contexte du modèle ; le brouillon
   appartient à l'hôte.
5. Une ressource épinglée n'est remplacée que par un contenu relu depuis sa
   source (jalon 1) ou par une mise à jour explicite de l'agent portant son
   identité (jalon 2) ; un rendu anonyme ne remplace jamais.
6. Tout stockage nouveau reste local au périmètre de l'instance ; rien ne
   quitte la machine. Les copies de contenu ou de chemin et les téléchargements
   ne contiennent pas de métadonnées de l'index ; la copie explicite d'une
   référence de provenance est le seul geste qui les porte, de façon bornée, et
   ne contient jamais le contenu de l'artefact.

### Base vérifiée (résumé)

- **Galerie au commit `087b700` (v0.3.0, 2026-10-28) :** portées
  Session/Projet-Chats/Tout avec explorateur d'espaces ; index de
  métadonnées borné (jamais de contenu) ; aperçus isolés réseau bloqué ;
  références de provenance sans envoi ; préférences persistées ; FR/EN ;
  thème de l'hôte. **Pas** de copie, ni téléchargement, ni visualiseur
  immersif, ni annotations, ni épinglage, ni actions natives.
- **Cœur de référence (branche `standards/mcp-apps`, inspecté le 2026-11-01) :**
  rendu en ligne des pages auto-contenues, panneau de fichiers de l'hôte ;
  **pas** d'action fichiers générique pour les artefacts (la révélation native
  existante ne sert que des flux internes précis) et **aucun** contrat de mise
  à jour d'artefact par l'agent.

### Non-prétendu

- Rien n'affirme que les contrats du jalon 2 existent : ils sont des objectifs
  approuvés et différés.
- La limite SDK 2.5.2 (échelle d'interface et espacement non transmis) reste
  documentée ; aucune parité d'apparence n'est prétendue.
- Ce document est un document de planification interne, pas une documentation
  publique ; `docs/specs/**` et `docs/adr/**` sont exclus du site public VitePress.

### Politique de modèles

Consignée dans le wiki du projet (Agent-OS) : sous-agents Mistral ; DeepSeek
V4.1 Flash pour le code bien dirigé ; GLM 5.3 Flash pour les images ; GLM 5.3
sinon ; Mistral Large (dernière) avec parcimonie.
