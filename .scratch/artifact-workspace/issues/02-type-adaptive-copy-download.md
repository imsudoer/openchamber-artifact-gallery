# 02: Copie et téléchargement adaptatifs au type d'artefact

**Milestone:** 1 — requis pour la version fonctionnelle (extension seule).

**What to build:** Depuis une carte et depuis la vue détaillée de la galerie,
copier ou télécharger l'artefact original, avec une action adaptée au type :
la copie met le contenu textuel dans le presse-papiers quand le type le permet
(source HTML pour une page rendue ou HTML local, texte pour Markdown, texte et
CSV/TSV), sinon elle copie le chemin local ou la référence de provenance ; le
téléchargement enregistre l'original via le
mécanisme d'enregistrement de l'hôte, avec un nom de fichier repris du titre
ou du fichier d'origine. La source est relue au moment de l'action ; une
source indisponible produit un refus explicite, jamais un contenu partiel ni
les octets d'aperçu temporaires.

**Blocked by:** None (can start immediately).

**Status:** done (2026-11-01, jalon 1 clos ; collage externe et hôte réel non
vérifiés, voir clôture)

- [ ] Copier fonctionne pour chaque type : contenu source HTML ou texte pour
      les artefacts textuels, chemin local ou référence de provenance pour les
      images, captures et documents, vérifiable par collage dans un outil externe.
- [x] Les types non textuels (PDF, bureautique) ne promettent jamais une copie
      du contenu binaire ; le téléchargement reste proposé.
- [x] Télécharger enregistre les octets originaux via le mécanisme
      d'enregistrement de l'hôte, avec un nom de fichier par défaut repris du
      titre ou du fichier d'origine.
- [x] Une source supprimée, déplacée ou illisible produit un état indisponible
      explicite et identique partout ; aucun fichier ni presse-papiers partiel
      n'est produit (test de refus).
- [x] Ni les copies de contenu ou de chemin ni le fichier téléchargé ne
      contiennent de métadonnées de l'index au-delà du contenu et du nom de
      l'artefact ; seule la copie explicite d'une référence de provenance porte
      une provenance bornée, jamais le contenu (invariant de confiance ; test de
      non-fuite et test de provenance distincte).
- [x] Un refus de l'environnement (par exemple presse-papiers non accordé)
      s'affiche comme un échec explicite et reproductible, jamais comme un
      silence.
- [x] Les libellés existent en français et en anglais et suivent la préférence
      de langue en vigueur.
- [ ] Couverture par les coutures existantes : contrats service/domaine et
      vrai navigateur avec hôte synthétique (chaque type copiable, refus de
      source indisponible, non-fuite) ; une vérification sur l'hôte réel local
      confirme copie et téléchargement sans publication ni données privées.

**Implémentation (2026-11-01) :** copie et téléchargement livrés en extension
seule. Le cadre invité de l'hôte n'autorise pas `allow-downloads` : le
téléchargement passe par le service local authentifié vers `~/Downloads`, avec
relecture de la source, nom sûr sans écrasement et refus explicite. C'est le
mécanisme approuvé pour le jalon 1, sans déplacement vers le cœur. Pour une pièce
jointe sans chemin local, l'action explicite **Copier la référence** copie la même
référence de provenance bornée que l'ajout au brouillon (titre, espace, session,
message, source et lien), jamais son contenu ; les copies de contenu ou de chemin
et le téléchargement ne portent aucune métadonnée de l'index. La limite du
presse-papiers utilise une seule clé de locale avec `{count}`, interpolée par le
panneau en français comme en anglais, sans message français pré-interpolé côté
service. Vérifié par les tests backend et le navigateur synthétique. Restent à
faire : le collage dans un outil externe et la vérification sur l'hôte réel local
(aucune revendication de vérification sur hôte réel).

**Clôture du jalon (2026-11-01, intégration `86da2af`) :** état final vérifié
sur l'arbre d'intégration : `bun test src/` (57 tests, 345 assertions), build,
docs, suite navigateur complète avec clics pointeur réels à 360 px, benchmark,
site et paquet. Limites explicites maintenues : la copie n'a pas été vérifiée
par collage dans un outil externe ni sur l'hôte OpenChamber réel (les deux cases
ci-dessus restent décochées pour cette raison) ; la vérification reste navigateur
+ hôte synthétique, sans Safari, Firefox ni mobile.
