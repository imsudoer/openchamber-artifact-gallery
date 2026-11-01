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

**Status:** done (2026-11-01, jalon 1 clos ; hôte réel non vérifié, voir clôture)

- [x] Chaque action d'artefact est atteignable au clavier, avec focus visible,
      nom accessible et ordre de tabulation cohérent.
- [x] Les menus restent concis : actions principales visibles, actions
      secondaires dans un seul menu de débordement ; aucune liste exhaustive.
- [x] Les icônes sont des SVG en ligne dont le trait suit les couleurs du
      thème de l'hôte, en clair comme en sombre, sans image tramée ni emoji.
- [x] Avec la réduction de mouvement active, aucune animation ne joue (ou se
      réduit à un changement instantané) ; par défaut, les transitions restent
      discrètes.
- [x] Le succès, l'échec et l'indisponibilité des actions sont annoncés au
      lecteur d'écran.
- [x] Tous les nouveaux libellés existent en français et en anglais et suivent
      la préférence de langue (automatique ou explicite) déjà en vigueur.
- [x] Couverture en vrai navigateur avec hôte synthétique : thème clair/sombre,
      changement de locale, navigation clavier, réduction de mouvement et
      annonce des états.

**Implémentation (2026-11-01) :** présentation livrée en extension seule, sans
changement des contrats de copie/téléchargement du billet 02. Chaque carte garde
**Ajouter au message** visible et regroupe **Copier**/**Télécharger** dans un
unique menu de débordement ; la vue détaillée y ajoute **Voir la session**. Le
menu réutilise `mountMenu` du SDK (rôles `menu`/`menuitem`, `aria-haspopup`,
`aria-expanded`, flèches, Échap, focus rendu au déclencheur). Les icônes sont un
petit jeu SVG en ligne en `currentColor`, sans image ni emoji ;
l'icône Chats remplace le glyphe texte. Le focus est restitué après redessin
d'une portée, d'un espace ou d'une page, après fermeture d'un aperçu ou des
réglages, et le popover **Explorer** expose `aria-expanded`/`aria-controls`. Les
résultats passent par des régions `status`/`alert` atomiques ; une ligne
**Dernière lecture** indique le dernier rafraîchissement. Les écritures de
préférences sont sérialisées, réessayées une fois et signalées explicitement en
cas d'échec. Transitions courtes neutralisées par `prefers-reduced-motion`.

Vérifié par `bun test src/` (34 tests, 225 assertions), `bun run build`,
`bun run docs:build` et la suite navigateur compilée avec hôte synthétique :
menu clavier et restitution du focus, icônes thémées clair/sombre, locale FR/EN,
réduction de mouvement, annonces, titre long insécable, fenêtre étroite, refus
d'écriture des préférences. La suite de copie/téléchargement du billet 02 passe
inchangée via le menu. Restent hors de cette tranche : le visualiseur immersif,
les annotations et l'épinglage (billets 06, 09, 10), et la vérification sur
l'hôte réel local des nouveaux menus.

**Revue visuelle (cycle 1) :** l'avatar Chats vide garde son ton discret mais
passe à 16 px avec un trait de 2 px, contraste calculé ≥ 4,5:1 en clair et en
sombre ; la puce de référence n'expose plus d'identifiant interne et affiche le
titre de l'artefact suivi de son espace (« Release checklist Studio »), tandis
que l'identité stable reste dans la charge `data`. Captures publiques
`docs/assets/host-*.png` régénérées avec l'hôte isolé 2.5.2 ; assertions
navigateur et hôte ajoutées pour les deux défauts.

**Clôture du jalon (2026-11-01, intégration `86da2af`) :** revue visuelle finale
PASS. État final vérifié sur l'arbre d'intégration : `bun test src/` (57 tests,
345 assertions), build, docs, suite navigateur complète avec clics pointeur
réels à 360 px, benchmark, site et paquet. Limites explicites maintenues : la
revue visuelle s'appuie sur l'hôte synthétique (jetons du fixture) et les
captures publiques, pas sur l'hôte OpenChamber réel ; clavier, lecteur d'écran
et états ouverts des menus restent couverts par les assertions navigateur, sans
Safari, Firefox ni mobile.
