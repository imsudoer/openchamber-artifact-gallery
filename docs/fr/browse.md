# Retrouver un artefact

## Choisir une portée

| Portée | Contenu |
| --- | --- |
| **Session** | La conversation active. Une nouvelle session commence vide. |
| **Projet / Chats** | L’espace de la conversation active. |
| **Tout** | Projets, Chats gérés et sources identifiables sans espace connu. |
| **Tous les projets** | Les projets uniquement, sans Chats ni espaces inconnus. |

![Explorateur de la galerie dans OpenChamber](../assets/host-gallery.png)

La page complète possède un explorateur d’espaces. En panneau ou fenêtre étroite,
choisis **Tout**, puis **Explorer**. Quand l’index a écarté des sessions
anciennes, **Indexés** et une note le signalent. Un projet non identifié
n’est jamais assimilé à Chats.

## Chercher et filtrer

Cherche un titre ou une conversation source, puis filtre par type : page, image,
tableau ou document. Dates et heures utilisent le fuseau horaire de ton appareil.
Les réglages proposent 12 artefacts par page, ou 24. Le panneau les affiche en
rangées : ouvre l’artefact, ouvre-le en plein écran ou utilise **⋯** pour les
autres actions. La page complète garde les grandes vignettes.

Les commandes de pagination apparaissent seulement s’il y a plusieurs pages.
Une liste vide, une lecture en cours et un échec ont des messages distincts.
En cas d’échec, **Réessayer** relance la lecture ; les résultats connus restent visibles.

## Lecteur focalisé et Bibliothèque

Choisis **Plein écran** sur la vignette d’une carte, dans la vue détaillée ou sur
un aperçu épinglé. Le lecteur focalisé remplit le panneau avec l’artefact seul :
son espacement intérieur, un contrôle de fermeture, les actions directes
ajouter/copier/télécharger/épingler, et précédent/suivant plus un curseur
`n / total` pour la page déjà chargée. Les flèches déplacent aussi entre les
artefacts. Il conserve le bac d’aperçu et les bornes de chargement, n’affiche
qu’un seul cadre, ne précharge jamais un autre artefact, et se referme sur
exactement la carte ou la vue détaillée d’origine. **Annotations** ouvre
l’interface existante en tiroir compact.

**Parcourir les artefacts** ouvre le gestionnaire de ressources sur le même artefact :
l’option **Plus récent**, les filtres de type et de portée, la liste des
ressources, la pagination, les épingles et les annotations. Il s’ouvre depuis la
vue détaillée et depuis le lecteur focalisé ; **Lecture** revient au mode
focalisé. Le lecteur focalisé ne parcourt que la page déjà chargée ; la
Bibliothèque garde la pagination complète.

L’option **Plus récent** regroupe les artefacts par ressource : les fichiers
par chemin normalisé, les pages rendues immuables par titre exact dans la portée
choisie. Quand elle est active, une courte aide sous l’option rappelle cette
règle ; son infobulle donne l’explication complète. Les pièces jointes ne sont
jamais regroupées. Combine-la avec le filtre
par type et la portée Session, Projet/Chats ou Tout. La date, l’espace, la
conversation et l’origine affichés identifient la version lue. Les filtres de la
Bibliothèque et l’option de dernière version persistent sur cette instance
OpenChamber. Une source supprimée ou déplacée s’affiche comme indisponible ; la
Bibliothèque ne substitue jamais un aperçu antérieur.

## Annoter un artefact

Dans le visualiseur, sélectionne du texte dans l’aperçu d’une page HTML puis
choisis **Annoter la sélection** pour ancrer un commentaire local à ce passage
précis. Dans le lecteur focalisé, ouvre d’abord **Annotations** pour atteindre la
même liste et les mêmes contrôles. Les autres types d’artefact, et les sélections que la page ne sait pas
mesurer, reçoivent un ancrage **artefact entier** explicite plutôt qu’un ancrage
approximatif. Les commentaires se modifient et se suppriment depuis la liste.

Les annotations restent sur cette instance OpenChamber, sont rattachées à
l’artefact et restent lisibles quand sa source disparaît. **Insérer une
référence** ajoute une puce de provenance au brouillon courant ; rien n’est
envoyé. Ouvrir cette puce rouvre le visualiseur sur l’ancre. Si une version
ultérieure ne contient plus le texte cité, le commentaire reste stocké et porte
la mention d’ancre introuvable dans cette version.
## Épingler une ressource

**Épingler** sur une carte, dans la vue détaillée ou dans le visualiseur garde un
artefact en vue sous une identité locale attribuée à l’épinglage. Les artefacts
épinglés restent listés dans une bande **Épinglés** au-dessus de la galerie, hors
des filtres en cours, et l’épingle survit au rechargement du panneau. Désépingler
ne retire que l’épingle.

Dans le panneau latéral, la bande des épinglés pilote aussi un aperçu compact
au-dessus de la liste. Choisis une puce pour y afficher cet artefact ;
**Rafraîchir la source** le relit, **Plein écran** ouvre le lecteur focalisé, et
désépingler l’artefact affiché masque l’aperçu. L’aperçu se recharge à la
réouverture du panneau et quand il redevient visible. Il n’a pas de
rafraîchissement périodique propre, et tant qu’il est affiché, cinq vignettes au
plus restent actives. La page complète garde la bande des épinglés sans cet
aperçu.

La même épingle la plus récente alimente aussi la section **Artifact Gallery**
dans Work Status. Elle affiche un seul aperçu vivant et compact, avec
**Ouvrir** pour rejoindre la galerie complète ou le lecteur. La section ne lit
que les épingles et la source épinglée : elle ne scanne pas les sessions, ne
restaure pas le cache de l’index et ne lance pas les minuteurs de la galerie.
Sans épingle, elle affiche un court état vide et la même action **Ouvrir**.

Une ressource épinglée relit sa source à l’ouverture et quand tu choisis
**Rafraîchir la source** dans la Bibliothèque ; tant que le visualiseur est visible,
elle se rafraîchit aussi toutes les 60 secondes. Le rafraîchissement périodique est
suspendu quand le panneau est masqué et se désactive dans les réglages. La
Bibliothèque affiche l’heure du dernier rafraîchissement. Une épingle de fichier
suit la représentation la plus récente de son chemin normalisé dans la portée de
l’épingle ; une page immuable n’est re-résolue que comme le rendu le plus récent
portant le titre exact épinglé. Le visualiseur conserve sa position de défilement
(page en cadre ou texte de document) et le zoom du parent, et il est remplacé en
une seule fois. Une source indisponible est signalée explicitement ; le cadre
précédent reste affiché et rien n’est substitué.

## Changer de conversation

La portée reste sélectionnée. Recherche, type, page et aperçu détaillé se
réinitialisent. Un espace explicitement choisi sous **Tout** reste sélectionné.
La destination **Ajout au brouillon** suit la conversation active, pas l’espace
exploré. [Réutiliser une référence](reuse.md).

## Actualiser

L’ouverture lance un scan. Tant que la galerie est visible, l’actualisation
automatique vérifie les sessions modifiées environ chaque minute. **Actualiser**
demande un scan immédiat. Tu peux désactiver l’actualisation périodique ; un scan
déjà commencé peut finir. Une lecture en échec conserve les références existantes.
