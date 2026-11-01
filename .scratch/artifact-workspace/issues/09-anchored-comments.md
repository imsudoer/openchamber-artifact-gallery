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

**Status:** done (2026-11-01, jalon 1 clos ; hôte réel non vérifié, voir clôture)

- [x] Ajouter, modifier et supprimer une annotation ancrée fonctionne dans le
      visualiseur ; la liste des annotations est visible et navigable.
- [x] Quand un type ne permet pas un ancrage précis, l'annotation s'ancre à
      l'artefact entier et l'interface le libelle explicitement.
- [x] Les annotations survivent à la fermeture et à la réouverture
      (persistance locale au périmètre de l'instance ; rien ne quitte la
      machine).
- [x] L'insertion de référence ajoute une puce de provenance au brouillon de
      la conversation active, pointant l'artefact et l'ancre, sans contenu
      complet ni envoi ; l'hôte reste propriétaire du brouillon.
- [x] Cliquer la référence rouvre le visualiseur sur l'artefact et son ancre.
- [x] Invariant de sécurité (test de refus) : aucune annotation, nulle part
      dans le flux, ne déclenche l'envoi d'un message ni l'injection de contenu
      dans le contexte du modèle ; la référence ne part que si l'utilisateur
      envoie lui-même son brouillon.
- [x] Une annotation sur une source devenue indisponible reste lisible et
      distincte d'un artefact valide.
- [x] Accessibilité : création et liste atteignables au clavier, états annoncés
      au lecteur d'écran, réduction de mouvement respectée, libellés
      français/anglais complets.
- [x] Couverture : contrats service/domaine (persistance, résolution d'ancre,
      liaison au brouillon) et vrai navigateur avec hôte synthétique (parcours
      complet, test de refus du non-envoi).

**Implémentation (2026-11-01) :** annotations livrées en extension seule, sans
modification du cœur, du SDK ni du pont vendu, sans épinglage ni rafraîchissement
(billet 10), sans dessin, sans ancrage par coordonnées d'image et sans envoi
automatique. Le domaine pur `src/annotations.ts` porte l'ancre (forme exacte du
pont, texte limité à 2 000 caractères), la validation du stockage, la clé
`annotation:<uuid>`, le refus explicite au plafond de 500 et la référence bornée
(`data` = `{artifactId, sessionId, messageId, annotationId, anchor?}`, jamais le
contenu de l'artefact). Le panneau écrit une clé d'instance par annotation,
rattachée à l'`artifactId` (ADR 0002), et relit la liste par préfixe à chaque
ouverture. Les ancres textuelles viennent uniquement des messages `selection`
du pont existant ; une sélection sans ancre mesurable ou un type non ancrable
donne un ancrage « artefact entier » libellé. Les marques sont reposées après
chaque `load` de cadre (`theme` puis `marks`), et la résolution est vérifiée via
le pont d'évaluation (`CSS.highlights`) : une ancre perdue reste stockée et
porte la mention « Ancre introuvable dans cette version ». L'éditeur ouvert
porte `data-annotation-editor="true"` pour la suspension du rafraîchissement du
billet 10. La référence utilise `host.attach` seulement (jamais `prompt`,
`send` ni `compose`) ; une puce ancienne qui ne porte que `artifactId` ouvre
toujours la vue détaillée, une puce avec `annotationId` rouvre le visualiseur
sur l'artefact exact et révèle l'ancre.

Vérifié par `bun test` (47 tests, 294 assertions, dont `src/annotations.test.ts`),
`bun run build` (`panel/main.js` 387 844 octets), `bun run docs:build`, la suite
navigateur compilée avec hôte synthétique (sélection réelle dans la page, marque
peinte, création/édition/suppression, référence `attach` bornée sans
`prompt`/`send`/`compose`, réouverture sur l'ancre avec révélation, puce
ancienne compatible, persistance après rechargement, ancre perdue libellée,
repli « artefact entier » pour type non ancrable et sélection non mesurable,
clavier, FR/EN), `test/benchmark.ts` (24 cartes, 6 iframes actives, index
initial 9 174 octets, index inchangé 376 octets) et `test/site.ts` (23 pages,
390/1440 px). Limites : la vérification d'ancre dépend du pont d'évaluation et
de l'API Highlight — sans eux la liste ne prétend pas qu'une ancre est perdue ;
la liste relit une clé par annotation (plafond 500, quota d'instance partagé
avec le cache) ; le plafond et les refus de taille sont couverts par les tests
purs, pas par 500 écritures navigateur ; pas de vérification visuelle sur l'hôte
réel, ni Safari, Firefox ou mobile. L’intégration `5a1a0fc` (réparation
visuelle du billet 06 : pagination du visualiseur, état indisponible) a été
fusionnée après la première vérification ; `bun test`, le build, la suite
navigateur, le benchmark et le site ont été repassés sur l’arbre fusionné.

**Réparation visuelle (cycle 1, 2026-11-01) :** la QA visuelle réelle avait
mesuré deux défauts. À 360 px, `.viewer-annotations` tombait à 9 px sous le
pagination et les clics sur « Annoter » / « Enregistrer » étaient interceptés :
le corps du visualiseur défile désormais sous un pied de page hors flux, la zone
d’aperçu ne prend plus tout l’espace, et seule la liste d’annotations défile, avec
l’en-tête et le bouton d’ajout fixes. En thème clair, la marque peinte était
invisible : le remplissage mélange maintenant la sélection hôte avec l’accent et
ajoute un soulignement lisible (`--oc-quote-mark-strong`), en clair comme en
sombre, sans changer le mécanisme de marques du pont vendu. Les confirmations
d’action prennent le ton succès lisible. Assertions navigateur réelles ajoutées :
géométrie et test de collision au clic à 360 px, création et enregistrement
d’une annotation à cette largeur, contraste calculé de la marque en clair et en
sombre, et non-chevauchement actions/annotations/pagination. Vérification finale :
`bun test src/` (57 tests, 345 assertions), build, docs, suite navigateur,
benchmark, site, release dry-run et paquet. Limite inchangée : la QA sur l’hôte
réel et les autres navigateurs reste non faite.

**Clôture du jalon (2026-11-01, intégration `86da2af`) :** revue visuelle finale
PASS (visuel + interaction réelle, 1440/760/360 px, clair et sombre : blocage
360 px résolu par vrais clics pointeur, marque visible dans les deux thèmes,
en-tête épinglé). État final vérifié sur l'arbre d'intégration : `bun test src/`
(57 tests, 345 assertions), build, docs, suite navigateur complète avec clics
pointeur réels à 360 px, benchmark, site et paquet. Limites explicites
maintenues : hôte synthétique et jetons du fixture (les jetons clairs de l'hôte
réel peuvent différer) ; pas de saisie tactile humaine, pas de parcours clavier
de la liste ni d'annonces lecteur d'écran vérifiés hors assertions ; pas
d'hôte réel, ni Safari, Firefox ou mobile.
