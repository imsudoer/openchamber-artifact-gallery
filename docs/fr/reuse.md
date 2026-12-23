# Prévisualiser et réutiliser

## Ouvrir un artefact

Sélectionne un artefact pour ouvrir son aperçu. La vue détaillée affiche d’abord
les commandes et un résumé de la source. Déplie **Détails (7 champs)** pour la
provenance complète, ou choisis **Voir la session** dans **⋯**. Si l’aperçu ne
charge pas, réessaie ou retourne à la liste ; les actions qui exigent la source
sont désactivées.

![Aperçu détaillé dans OpenChamber](../assets/host-preview.png)

| Format | Comportement |
| --- | --- |
| Page rendue / HTML local | Aperçu HTML isolé ; ressources externes bloquées. |
| Image / capture | Aperçu image, jusqu’à 10 Mio. |
| Markdown, texte, CSV / TSV | Texte lisible ; les tableaux affichent leur texte source. |
| PDF / Office | Lien vers la conversation pour le lecteur natif de l’hôte. |

Les anciennes réponses interactives restent lisibles, mais une demande expirée
ne peut pas être soumise à nouveau. La source est relue à l’ouverture : une
suppression ou un déplacement peut rendre l’aperçu indisponible.

## Ouvrir un rendu à côté du chat

Sur ordinateur, ouvre le menu **⋯** d’une réponse de l’assistant et choisis
**Open render beside chat**. Artifact Gallery s’ouvre dans le panneau latéral,
à droite par défaut. Si le message contient plusieurs rendus HTML, choisis un
titre dans l’ordre du message. Sans rendu HTML, le panneau indique **Aucun rendu
dans ce message.** Le panneau lit directement le message, sans
passer par l’index de la galerie. Pour répondre à un formulaire, utilise le rendu
d’origine dans le chat.

## Lecteur focalisé et Bibliothèque

**Plein écran** ouvre le lecteur focalisé : l’artefact seul, avec sa marge
d’aperçu adaptative, un contrôle de fermeture, les actions directes
ajouter/copier/télécharger/épingler, et précédent/suivant plus un curseur
`n / total` pour la page chargée. Les flèches déplacent aussi entre les artefacts.
**Annotations** ouvre l’interface existante en tiroir compact. Le lecteur focalisé
n’affiche qu’un seul cadre et ne précharge jamais un autre artefact.

**Parcourir les artefacts** ouvre le gestionnaire de ressources sur le même artefact :
filtres de dernière version, liste, pagination, épingles et annotations. Il
s’ouvre depuis la vue détaillée et depuis le lecteur focalisé ; **Lecture** revient
au mode focalisé. Le lecteur focalisé ne parcourt que la page chargée ; la
Bibliothèque garde la pagination complète.

![Lecteur focalisé montrant l’artefact seul](../assets/host-reader.png)

## Copier ou télécharger

Utilise **Copier** directement sur une carte, ou dans la vue détaillée et le
visualiseur. Une page rendue ou un HTML local copie sa source HTML ; Markdown,
texte et CSV/TSV copient leur texte. Les images, PDF, fichiers bureautiques et
autres binaires copient leur chemin local ; une pièce jointe sans chemin propose
**Copier la référence**, qui copie la même référence de provenance bornée que
**Ajouter au message** (titre, espace, session, message, source et lien), jamais
son contenu. Le presse-papiers accepte jusqu’à 32 000 caractères ; au-delà, l’échec
est explicite, et un refus du presse-papiers s’affiche comme une erreur.

Choisis **Télécharger** à côté pour enregistrer les octets originaux
dans ton dossier Téléchargements. Le nom vient du fichier d’origine ou du
titre ; un nom déjà pris reçoit un suffixe numérique. Une page rendue enregistre
sa source HTML. Une source supprimée ou déplacée échoue avant toute écriture. Les
copies de contenu ou de chemin et le fichier téléchargé ne contiennent que le
contenu de l’artefact (ou son chemin), jamais les identifiants de session, de
message, de projet ni les dates. Seule la copie explicite de référence porte cette
provenance bornée, et jamais le contenu de l’artefact.

## Ajouter au message

1. Garde la conversation destinataire active.
2. Retrouve l’artefact dans la portée souhaitée.
3. Clique sur **Ajouter au message** depuis sa carte ou son aperçu.
4. Vérifie la puce dans le compositeur, écris ton message et envoie quand tu es prêt.

![Référence dans le brouillon OpenChamber](../assets/host-reuse.png)

La puce contient des identifiants et la provenance, **pas le HTML ni les octets du
fichier**. Le contenu n’entre pas silencieusement dans le contexte du modèle.
Demande à l’agent de lire la source référencée lorsque tu en as besoin.

Clique sur la puce pour rouvrir l’artefact. Les brouillons appartiennent à
OpenChamber et restent liés à chaque session. Explorer un autre projet ne les déplace pas.

Utilise le bouton d’ajout : le glisser-déposer depuis le cadre isolé n’est pas
pris en charge. Les téléchargements passent par le service local de la galerie vers
ton dossier Téléchargements ; le cadre isolé ne peut pas déclencher directement un
téléchargement du navigateur. Les pièces jointes contenant tout l’artefact et les
mentions entre harnesses ne sont pas implémentées.
[Limites de lecture](privacy.md).
