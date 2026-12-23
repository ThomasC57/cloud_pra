# Site du plan de reprise d'activité

Ouvrir `index.html` dans un navigateur. Aucune installation ni connexion Internet n'est nécessaire : Three.js et les polices sont inclus.

- `js/data.js` : specs, prix, VM, procédures, pannes proposées
- `js/sim.js` : moteur de simulation (énergie, réseau, température, reprise)
- `js/view2d.js`, `js/view3d.js` : les deux schémas, pilotés par le même moteur
- `js/visite.js` : visite à la première personne de la salle, du couloir et des bureaux, même moteur
- `js/composants.js` : composants internes, performances et effet d'une panne
- `js/inspection.js` : ouverture animée d'un appareil dans la visite
- `js/app.js` : panneau, thème, calculateur de budget, listes à cocher
- `js/outils.js` : démonstration guidée, recherche (Ctrl K), lien de partage, plein écran, frise, export CSV
- `video/` : vidéo de présentation et son image d’accueil

Paramètres d'adresse : `?vue=3d` ou `visite`, `?cadre=site` ou `pra`, `?pannes=secteur.ups1`, `?demo`.

Publication sur GitHub Pages : voir le `README.md` à la racine.

Les durées de bascule, les puissances et les températures simulées sont des estimations.
