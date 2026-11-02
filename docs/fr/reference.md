# Référence technique

L’index runtime est un cache mémoire borné à 400 Kio, restauré avant le scan et
sauvegardé par le panneau dans `host.storage`, isolé par instance et supprimé à la
désinstallation. Les chunks restent sous 48 Kio de JSON UTF-8 ; un manifeste est
écrit en dernier, sans transaction garantie. Deux générations et les préférences
restent sous le quota de 2 Mio. Un bail service renouvelable sérialise les panneaux.
Les sessions les plus anciennes sont évincées sans toucher aux sources. Sans
stockage, scan et aperçus continuent en mode mémoire explicite. L’ancien fichier
`agent-os` n’est ni lu, ni migré, ni supprimé automatiquement.
Voir [confidentialité](privacy.md) pour les limites de fermeture du panneau.

La [référence complète en anglais](../reference.md) conserve les détails
d’architecture, les contrats de navigation, les limites du SDK et les mesures
synthétiques sur 1 000 références.

## Icônes des projets

Les icônes originales/personnalisées passent par la route interne authentifiée
`GET /project-icon?id=…&origin=…&theme=light|dark`, limitée aux projets du dernier
`/sync` et à son origine loopback validée. Elle appelle la route hôte interne
`/api/projects/{id encodé}/icon`, sans identifiants ni redirections : délai de 2,5 s,
5 Mio maximum, MIME PNG/JPEG/SVG/WebP/ICO uniquement, retour `{mime,data}` en base64
ou `null`. Tout échec, notamment 401/403, conserve l’initiale.

Le panneau utilise Blob → URL objet → `<img alt="">`, jamais du SVG injecté.
Cache mémoire : 200 entrées, 16 Mio d’octets image avant base64, deux requêtes
simultanées, clés origine/projet/thème. Les images affichées repassent à l’initiale
avant révocation des URL évincées. Les échecs et évictions restent mémorisés pour
éviter une nouvelle requête à chaque rendu. Changer d’origine/thème, rouvrir ou
basculer le réglage réinitialise ce cache. Désactiver **Icônes des projets**
(actif par défaut, préférence native) ignore les réponses tardives et libère les
URL ; la fermeture les libère aussi. Aucune image ne rejoint le disque ou l’index.
Ce budget ne plafonne ni la mémoire d’image décodée ni la RAM totale.

## Copie et téléchargement

**Copier** et **Télécharger** sont des actions directes sur chaque carte et dans la
vue détaillée comme dans le visualiseur. La copie relit la source au moment du geste : source HTML pour une page ou un HTML
local, texte pour Markdown/texte/CSV/TSV, chemin local pour les binaires, et
référence de provenance bornée pour une pièce jointe sans chemin. Cette action
explicite **Copier la référence** reprend la référence d’**Ajouter au message**
(titre, espace, session, message, source et lien), jamais le contenu. La limite du
presse-papiers hôte est de 32 000 caractères ; au-delà, l’échec est explicite, sans
troncature. Le téléchargement relit aussi la source, puis le service local écrit
les octets originaux dans `~/Downloads` avec un nom sûr et sans écrasement. Une
source indisponible échoue avant toute écriture. Les copies de contenu ou de chemin
et le fichier téléchargé ne contiennent pas de métadonnées de l’index ; seule la
copie explicite de référence porte la provenance bornée. Le cadre invité
n’autorisant pas `allow-downloads`, le service local est le chemin
d’enregistrement, sans modification du cœur ni du SDK.

### Ressources épinglées

**Épingler** est disponible sur les cartes, dans la vue détaillée et dans le
visualiseur. Une épingle enregistre une petite valeur validée sous sa propre clé
`pin:<uuid>`, avec une identité aléatoire attribuée à l’épinglage, l’`artifactId`
référencé et, pour les fichiers et les pages rendues, les données de résolution
(chemin normalisé, ou titre exact, plus l’ancrage de session ou de projet de la
portée). Cet ancrage empêche un artefact de même titre ou de même chemin dans une
autre session ou un autre projet d’être pris pour la ressource épinglée. Une
épingle de fichier suit la représentation la plus récente de son chemin normalisé
dans cette portée ; une épingle de page suit le titre exact le plus récent. Les
épingles sont plafonnées à 200 avec un refus explicite plutôt qu’une éviction
silencieuse, et la bande des épinglés résout chaque artefact via `/item`. Le
rafraîchissement périodique est une préférence locale sous `pin-refresh`, active
par défaut.

Une ressource épinglée se rafraîchit à l’ouverture, à la demande et toutes les
60 secondes tant que le visualiseur est visible, via les lectures `/preview` et
`/index` existantes et le chemin d’affichage existant : une greffe sur le
chargement du cadre s’exécute à chaque remplacement. Le rafraîchissement est
suspendu quand le panneau est masqué, quand la préférence est désactivée et quand
un élément marqué `data-annotation-editor="true"` est ouvert. Pour une page en
cadre, le défilement est capturé et restauré par le pont d’évaluation embarqué ;
pour un document Markdown, texte ou CSV/TSV, le panneau restaure le défilement de
la zone d’aperçu. Un échec du pont dégrade en absence de restauration. Le cadre est
remplacé par une seule affectation `srcdoc`. Une lecture en échec laisse le cadre
précédent et un avis explicite d’indisponibilité ; rien n’est substitué. Aucune
action d’épingle ou de rafraîchissement n’envoie de message ni n’écrit hors de
cette instance.

Sur la surface panneau uniquement, la bande des épinglés sélectionne aussi un
aperçu compact au-dessus de la liste. Il réutilise les lectures `/preview` et
`/index`, le bac isolé et le chemin `display`, et ajoute au plus un cadre ; tant
qu’il est affiché, le budget de vignettes passe de six à cinq pour que le total
reste à six. Il se recharge à la sélection, sur **Rafraîchir la source**, à la
réouverture du panneau et quand il redevient visible, sans minuterie ni
rafraîchissement périodique propre. Désépingler l’artefact affiché le masque ; un
rechargement sélectionne la première épingle dont la source se résout encore. La
surface page garde la bande sans cet aperçu.

### Lecteur focalisé et Bibliothèque

**Plein écran** ouvre le lecteur focalisé : le rendu seul, avec la marge
d’aperçu adaptative, un contrôle de fermeture, les actions directes
ajouter/copier/télécharger/épingler, et précédent/suivant plus un curseur de
position `n / total` pour la page déjà chargée. Les flèches déplacent aussi entre
les artefacts quand le lecteur a le focus. Le lecteur focalisé masque la liste des
ressources, la barre dernière version/type/portée, la pagination et la provenance,
garde un seul cadre d’aperçu et ne précharge jamais un autre artefact. Son bouton
**Annotations** ouvre l’interface existante en tiroir compact.

**Bibliothèque** est le gestionnaire de ressources : option dernière version,
filtres de type et de portée, liste, pagination, épingles et annotations. Il
s’ouvre depuis la vue détaillée et depuis le lecteur focalisé ; **Lecture** revient
au mode focalisé sur le même artefact. Changer de mode ne recharge pas l’aperçu.
Le lecteur focalisé ne parcourt que les lignes déjà chargées dans `viewerRows` ; il
ne demande pas les pages suivantes. La Bibliothèque garde la pagination complète.

### Section Work Status

`contributes.statusSection` réutilise `panel/index.html` avec le titre
**Artifact Gallery**, une hauteur initiale de 260 px et `defaultExpanded: true`.
Quand `ctx.surface === 'status'`, la page suit un chemin dédié : elle lit les
épingles existantes dans le stockage d’instance, retient la plus récente valide,
la résout via `GET /item` et affiche un seul aperçu avec le chemin `display` et
le bac à sable existants. Elle ne monte pas la galerie, ne restaure pas le cache
de l’index, ne scanne pas les sessions, ne lance pas les vignettes ni les
minuteurs de la galerie, et n’appelle jamais `/index`. **Ouvrir** appelle
`host.openSurface('plugin:artifact-gallery')`. La section publie sa hauteur via
un seul `ResizeObserver` et `host.setHeight`, plafonnée à 320 px, et le
déconnecte sur `pagehide`. Un changement de thème recharge seulement l’aperçu
du statut ; les états vide et indisponible restent explicites. Le cadre est
reconstruit depuis le stockage à chaque affichage par l’hôte.

## Usages courants

- [Retrouver un artefact](browse.md) : portées, filtres et actualisation.
- [Prévisualiser et réutiliser](reuse.md) : provenance et brouillon destinataire.
- [Confidentialité et limites](privacy.md) : stockage local, isolation et chargement.
- [Développement](development.md) : bundles suivis et vérifications isolées.

Les mesures synthétiques ne garantissent pas la mémoire ou le processeur consommés
par l’ensemble d’OpenChamber dans un usage réel.
