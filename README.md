# Koumoul

*Koumoul* veut dire « nuages » en breton.

Tableau de bord pour tablette : météo, qualité de l'air et pollens sur trois jours (matin, après-midi, soir). Ville par défaut : Lannilis (29870).

## Fonctionnement

- Application web installable (PWA), sans bibliothèque externe ni étape de construction.
- Mise à jour chaque matin à 7h00, et rechargement complet à ce moment-là.
- Les dernières données restent affichées si une source ou le réseau tombe.
- Quatre affichages, à choisir dans les réglages (roue dentée) : Ciel (par défaut), Tableau, Cadran, Classique.

## Sources

- [Open-Meteo](https://open-meteo.com/) : météo (modèles Météo-France), qualité de l'air et pollens (Copernicus CAMS). Usage non commercial.
- [Atmo France / Air Breizh](https://admindata.atmo-france.org/) : indice ATMO et indice pollen par commune (facultatif, compte gratuit). Données sous licence ODbL : « Atmo France et les Associations agréées de surveillance de la qualité de l'air ».
- [geo.api.gouv.fr](https://geo.api.gouv.fr/) : recherche des communes.

## Indices Atmo

Le serveur Atmo n'accepte pas les appels directs depuis un navigateur. Le robot `.github/workflows/atmo.yml` (GitHub Actions) se connecte donc deux fois par jour avec les secrets `ATMO_USER` et `ATMO_PASS` du dépôt, et écrit `atmo.json` pour les villes listées dans `villes.json`. Les identifiants ne sont jamais dans le code ni sur la tablette.

## Fichiers

- `index.html` : page et écran de réglages
- `js/data.js` : récupération des données et cache
- `js/themes.js` : les quatre affichages et les icônes animées
- `js/app.js` : réglages, horaire de 7h00, écran allumé
- `sw.js` : fonctionnement hors ligne
- `scripts/atmo.mjs`, `villes.json` : récupération des indices Atmo

## Publier une modification

Augmenter le numéro `?v=` des fichiers CSS et JS dans `index.html` et dans `sw.js` (et le nom du cache `koumoul-vN`), pour que la tablette charge bien la nouvelle version.
