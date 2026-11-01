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

**Status:** ready-for-agent

- [ ] Copier fonctionne pour chaque type : contenu source HTML ou texte pour
      les artefacts textuels, chemin local ou référence de provenance pour les
      images, captures et documents, vérifiable par collage dans un outil externe.
- [ ] Les types non textuels (PDF, bureautique) ne promettent jamais une copie
      du contenu binaire ; le téléchargement reste proposé.
- [ ] Télécharger enregistre les octets originaux via le mécanisme
      d'enregistrement de l'hôte, avec un nom de fichier par défaut repris du
      titre ou du fichier d'origine.
- [ ] Une source supprimée, déplacée ou illisible produit un état indisponible
      explicite et identique partout ; aucun fichier ni presse-papiers partiel
      n'est produit (test de refus).
- [ ] Ni le presse-papiers ni le fichier téléchargé ne contiennent de
      métadonnées de l'index au-delà du contenu et du nom de l'artefact
      (invariant de confiance ; test de non-fuite).
- [ ] Un refus de l'environnement (par exemple presse-papiers non accordé)
      s'affiche comme un échec explicite et reproductible, jamais comme un
      silence.
- [ ] Les libellés existent en français et en anglais et suivent la préférence
      de langue en vigueur.
- [ ] Couverture par les coutures existantes : contrats service/domaine et
      vrai navigateur avec hôte synthétique (chaque type copiable, refus de
      source indisponible, non-fuite) ; une vérification sur l'hôte réel local
      confirme copie et téléchargement sans publication ni données privées.
