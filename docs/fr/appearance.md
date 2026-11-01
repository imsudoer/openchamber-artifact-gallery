# Apparence et langue

## Suivre OpenChamber

La galerie suit le thème clair/sombre, les couleurs, la pile de polices et les
rayons reçus de l’hôte. Geist Sans est embarquée pour fonctionner hors ligne.
Les tailles de texte reprennent les tailles sémantiques par défaut d’OpenChamber.

![Galerie dans le thème clair OpenChamber](../assets/host-light.png)

::: info Limites du SDK 2.5.2
L’échelle d’interface et l’espacement personnalisés **ne sont pas transmis aux
extensions**. Un changement de police ou de rayon seul peut nécessiter de rouvrir
la galerie. Les polices web non embarquées peuvent utiliser une police de repli.
Une synchronisation complète nécessite une évolution de l’hôte et du SDK.
:::

## Icônes des projets

**Réglages de la galerie → Icônes des projets** est activé par défaut. L’explorateur
et son menu affichent immédiatement l’initiale, puis essaient l’image originale ou
personnalisée du projet pour le thème courant. Ce chargement est opportuniste : une
image absente ou une authentification exigée par l’hôte conserve l’initiale.
Désactiver libère les images et arrête les requêtes. Seul le réglage est conservé ;
les images restent en mémoire.

## Actions, icônes et clavier

Chaque carte garde **Ajouter au message** et **Épingler** visibles, ajoute
**Copier**, **Télécharger** et **Plein écran** en actions directes, et ne garde que
**Voir la session** dans un unique petit menu de débordement. La vue détaillée et le
visualiseur affichent copier et télécharger en boutons icône + texte ; la vue
détaillée expose aussi le plein écran directement. Une pastille de type compacte dans
la ligne de métadonnées de chaque carte indique le format large — page, image,
document ou tableau — sans couvrir le titre propre à la page rendue. Les contrôles
Réglages et Actualiser de la barre gardent la forme icône + texte de l’hôte. Les
actions utilisent des icônes SVG au trait qui reprennent les couleurs de l’hôte en
clair comme en sombre ; aucune image tramée ni emoji ne remplace un contrôle.

Tout est atteignable au clavier. `Tab` parcourt les contrôles, `Entrée` ou `Espace`
les active, les flèches circulent dans le menu d’actions et `Échap` le referme. Le
focus revient au contrôle qui a ouvert un menu, un aperçu ou les réglages, y compris
quand la galerie redessine une portée, un espace ou une page. Les résultats des
actions sont annoncés par des régions de statut et d’alerte, et une ligne compacte
**Dernière lecture** indique le dernier rafraîchissement de l’index.

Les transitions de survol et de focus restent courtes et discrètes. Quand l’hôte
demande la réduction des animations, transitions et animations sont désactivées.

## Choisir la langue

Dans **Réglages de la galerie → Langue** :

- **Automatique** suit OpenChamber : français pour une locale française, anglais sinon.
- **English** ou **Français** conserve une préférence prioritaire après rechargement.

Revenir à Automatique suit de nouveau l’hôte. Les titres et contenus utilisateur ne
sont pas traduits. L’entrée d’extension conserve le nom **Artifact Gallery**.
Le site public s’ouvre en anglais indépendamment de la langue de l’application.

## Régler les aperçus

![Réglages de la galerie dans OpenChamber](../assets/host-settings.png)

Les réglages contrôlent aussi l’actualisation automatique, 12 ou 24 cartes par page
et les aperçus. Les préférences sont regroupées sous **Affichage**, **Mise à jour**
et **Espaces** avec de petites icônes au trait ; les mêmes préférences et valeurs
enregistrées restent inchangées. **À l’ouverture uniquement** désactive les vignettes
vivantes sans empêcher l’aperçu détaillé.

La galerie s’adapte aux fenêtres étroites. Ces vérifications ne qualifient pas les
hôtes mobiles ou VS Code d’OpenChamber.

![Galerie dans une fenêtre OpenChamber étroite, avec des données fictives](../assets/host-narrow.png)
