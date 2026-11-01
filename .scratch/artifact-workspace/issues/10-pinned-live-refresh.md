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

**Status:** done (2026-11-01, jalon 1 clos ; hôte réel non vérifié, mise à jour
par l'agent différée au jalon 2, voir clôture)

- [x] Épingler et dé-épingler un artefact fonctionne depuis la galerie et le
      visualiseur ; l'identité attribuée survit aux rafraîchissements et aux
      réouvertures.
- [x] Le contenu se rafraîchit depuis la source à l'ouverture, à la demande et
      périodiquement quand la vue est visible ; le rafraîchissement est
      suspendu quand la vue est masquée ; les bornes de chargement existantes
      sont respectées.
- [x] Le rafraîchissement périodique est désactivable par préférence locale ;
      la date du dernier rafraîchissement est visible.
- [x] L'état de vue (défilement, zoom) et les annotations ancrées sont
      préservés à travers un rafraîchissement ; une ancre disparue reste stockée
      et est explicitement signalée introuvable ; le contenu affiché est toujours
      intégralement l'ancienne ou la nouvelle version (remplacement atomique).
- [x] Une source devenue indisponible affiche un état explicite, distinct d'un
      contenu valide ; aucune donnée d'aperçu périmée ne se substitue à
      l'original (test de refus).
- [x] Invariant (test de refus) : aucune mise à jour n'est reçue d'un canal
      autre que la relecture de la source ; aucun envoi au modèle ; aucune
      écriture hors de la machine.
- [x] Les garanties d'isolement des aperçus s'appliquent sans changement (bac
      opaque, réseau bloqué).
- [x] La mise à jour explicite par l'agent via de nouveaux contrats reste
      documentée comme capacité différée (jalon 2), non promise ici.
- [x] Couverture : contrats service/domaine (identité stable, remplacement
      atomique, préservation vue/annotations, refus de source indisponible) et
      vrai navigateur avec hôte synthétique (épinglage, rafraîchissement borné,
      désactivation, états).

**Implémentation (2026-11-01) :** épinglage livré en extension seule, sans
modification du cœur ni du SDK, sans canal de poussée, sans envoi au modèle et
sans contournement du bac isolé. Le domaine pur `src/pins.ts` attribue à
l'épinglage un `pinId = crypto.randomUUID()` qui référence l'`artifactId` et,
pour les fichiers et les pages rendues, les données de résolution (chemin
normalisé, ou titre exact et portée) ; les pièces jointes n'en portent pas. Le
stockage garde une clé validée par épingle (`pin:<uuid>`), plafonnée à 200 avec
refus explicite plutôt qu'éviction silencieuse ; une valeur corrompue est
ignorée sans masquer les autres et aucune clé d'annotation n'est lue ni écrite.
La préférence de rafraîchissement vit sous `pin-refresh`.

L'épinglage est un bouton d'action sur la carte, dans la vue détaillée et dans le
visualiseur ; la bande « Épinglés » garde les ressources visibles hors des
filtres, signale une source disparue comme indisponible et permet de la
désépingler. Une ressource épinglée relit sa source à l'ouverture (le `/preview`
existant), à la demande et toutes les 60 secondes tant que le visualiseur est
visible ; le rafraîchissement périodique est suspendu quand le panneau est masqué,
quand la préférence est désactivée et quand un élément `data-annotation-editor`
est ouvert (un rafraîchissement explicite est alors refusé avec un message, sans
perdre le brouillon). L'heure du dernier rafraîchissement est affichée. Une page
immuable n'est re-résolue que comme le rendu le plus récent portant le titre exact
dans la portée de l'épingle ; un fichier est relu depuis sa source ; une pièce
jointe reste immuable. Le remplacement passe par le chemin d'affichage existant
(une seule affectation `srcdoc`, donc entièrement l'ancienne ou la nouvelle
version) : une greffe sur le chargement du cadre s'exécute à chaque
rafraîchissement, ce qui prépare la repeinture des marques du billet 09. Le
défilement est capturé et restauré par le pont d'évaluation embarqué, le zoom
appartient au parent et survit ; un échec du pont dégrade en absence de
restauration. Une lecture en échec laisse le cadre précédent et affiche un avis
explicite, sans substitution d'aperçu périmé. Aucune action n'appelle
prompt/send/compose.

Vérifié par `bun test src/` (48 tests, 286 assertions, dont 9 tests purs sur
l'identité, la validation, le plafond, la résolution par type et la politique de
rafraîchissement), `bun run build`, `bun run docs:build`, la suite navigateur
compilée avec hôte synthétique (épinglage carte/visualiseur, identité conservée
après rechargement, bande épinglée, désépinglage, rafraîchissement à la demande
et périodique, suspension quand masqué, désactivation persistée, remplacement
atomique pendant une lecture en vol, défilement et zoom préservés, source
indisponible explicite, source épinglée disparue, greffe de chargement de cadre,
pause pendant l'édition d'annotation, clé d'annotation intacte, aucun envoi),
`test/benchmark.ts` (24 cartes, 6 iframes actives, index initial 9 174 octets,
index inchangé 376 octets) et `test/site.ts` (23 pages, 390/1440 px). Captures
publiques non modifiées.

Limites : la mise à jour pilotée par l'agent reste une capacité différée du
jalon 2, non promise ici ; aucun contrôle de zoom n'existe encore, seul un zoom
appartenant au parent est préservé ; l'intervalle périodique est fixe (60 s) ;
la re-résolution par titre lit la première page de 24 lignes (commentaire
`shortcut:`) ; pas de vérification visuelle sur l'hôte réel, ni Safari, Firefox
ou mobile.

**Intégration avec le billet 09 (2026-11-01) :** fusion du tip d'intégration
`11ba05c` dans la branche du billet. Les deux fonctionnalités restent
indépendantes : les annotations sont indexées par `artifactId`, les épingles par
`pinId`, et aucun des deux stocks n'est lu ni écrit par l'autre. Le
rafraîchissement épinglé passe par le chemin d'affichage existant, donc la
repeinture des marques du billet 09 s'exécute à chaque chargement de cadre ; un
éditeur d'annotation ouvert suspend le rafraîchissement périodique (la tentative
saute et se réarme, donc il reprend à la fermeture) et refuse un rafraîchissement
explicite sans perdre le brouillon. Une page re-résolue charge ses propres
annotations et reste reconnue comme la ressource épinglée. Vérifié par
`bun test src/` (56 tests, 334 assertions), `bun run build`, `bun run docs:build`,
la suite navigateur complète (billets 09 et 10 plus un bloc combiné : une
repeinture de marque après rafraîchissement épinglé, une ancre disparue toujours
stockée et signalée, la pause puis la reprise du rafraîchissement périodique
pendant l'édition, le maintien des annotations après désépinglage/réépinglage et
l'absence d'envoi), `test/benchmark.ts` et `test/site.ts` (23 pages,
390/1440 px). Limite connue : deux épingles dont les titres se résolvent vers le
même rendu restent distinctes dans la bande, mais le visualiseur n'en désépingle
qu'une à la fois.

**Réparation de revue (cycle 1, 2026-11-01) :** l'identité d'épingle porte
désormais l'ancrage de portée (`sessionId` pour une épingle de session,
`projectId` pour une épingle d'espace) et `resolvePin` réutilise l'identité
`resourceKey` de `src/latest.ts` : une épingle de fichier suit la représentation
la plus récente de son chemin normalisé dans cette portée, une épingle de page le
titre exact le plus récent, et un artefact de même titre ou de même chemin dans
une autre session/projet n'est plus considéré comme épinglé. Une épingle posée
depuis une carte ou la vue détaillée suit la portée de la galerie ; depuis le
visualiseur, la portée du visualiseur. Le rafraîchissement restaure aussi le
défilement d'un document Markdown/texte/CSV/TSV sans cadre, la date du premier
affichage utilise la même résolution que le bouton, et la préférence périodique
ne porte plus de paramètre `editing` mort (l'éditeur est vérifié par l'appelant).
Limites résiduelles assumées : plafond de 200 épingles et re-résolution sur la
première page de 24 candidats, sans refonte stockage/performance ; pas de
vérification sur l'hôte réel.

**Réparation visuelle (cycle 1, 2026-11-01) :** le bloc CSS du bandeau d'épingles
perdu à la fusion (`d6ec964`) est restauré et adapté : chips bordées au rayon des
cartes, titre long avec ellipse et largeur bornée, méta atténuée, état enfoncé
`--oc-selection`, statut de rafraîchissement aligné sur la ligne « N ressources ».
À 360 px, le corps du visualiseur défile au-dessus d'un pied de page hors flux :
actions, annotations et pagination ne se chevauchent plus, et le bandeau ne
déborde plus horizontalement. Un échec de rafraîchissement prend le ton erreur,
une suspension le ton avertissement, et l'horodatage inclut les secondes pour
rendre un rafraîchissement répété observable. Assertions navigateur ajoutées :
`scrollWidth ≤ clientWidth` à 360 px en clair et sombre, styles calculés des chips
et du bouton enfoncé, contraste, clic réel sur une épingle, géométrie
corps/pagination et test de collision sur les actions. Le comportement de
rafraîchissement n'est pas modifié. Limite signalée : le contraste du texte
d'erreur dépend du jeton `--oc-error-text` fourni par l'hôte (2,88:1 dans le
thème sombre du fixture) ; le ton erreur est appliqué sans remplacer ce jeton.
Vérification finale du cycle 1 : `bun test src/` (57 tests, 345 assertions),
`bun run build`, `bun run docs:build`, suite navigateur complète, benchmark
(1 000 références, 24 cartes, 6 iframes), site (23 pages, 390/1440 px),
`bun test/release.ts`, `bun run release:dry-run --check` et paquet Node isolé.
Aucune vérification sur hôte réel, Safari, Firefox ni mobile.

**Réparation mobile (cycle 2, 2026-11-01) :** à 360 px, la liste horizontale des
ressources du visualiseur s'effondrait à `clientHeight: 0` après la réparation de
l'empilement. La media query ≤ 700 px lui donne maintenant une hauteur définie de
9 rem, avec défilement horizontal ; le corps du visualiseur reste défilant, les
annotations ne s'effondrent pas, les actions restent au-dessus du pager et aucun
débordement horizontal n'apparaît. Assertion navigateur ajoutée : hauteur visible
de `.viewer-list`, puce ressource testée au point de collision et sélectionnée par
un vrai clic pointeur. Suite navigateur complète, `bun test src/` et le build
repassés.

**Clôture du jalon (2026-11-01, intégration `86da2af`) :** revue visuelle finale
PASS (bande des ressources visible et cliquable au pointeur à 360 px, aucun
chevauchement ni débordement ; défauts des cycles précédents corrigés et prouvés
par captures et mesures). État final vérifié sur l'arbre d'intégration :
`bun test src/` (57 tests, 345 assertions), build, docs, suite navigateur
complète avec clics pointeur réels à 360 px, benchmark, site et paquet, et
`bun run release:dry-run --check` proposant 0.4.0 sans publication. Limites
explicites maintenues : hôte synthétique et jetons du fixture (contraste du
texte d'erreur dépend du jeton `--oc-error-text` de l'hôte) ; pas de
vérification sur l'hôte réel, ni Safari, Firefox ou mobile ; plafond de 200
épingles et re-résolution sur la première page de 24 candidats assumés ;
intervalle périodique fixe (60 s) ; la mise à jour pilotée par l'agent reste
différée au jalon 2.
