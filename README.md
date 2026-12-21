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

Les identifiants Atmo sont saisis dans l'appli et restent dans le navigateur de la tablette. Ils ne sont jamais dans ce dépôt.

## Fichiers

- `index.html` : page et écran de réglages
- `js/data.js` : récupération des données et cache
- `js/themes.js` : les quatre affichages et les icônes animées
- `js/app.js` : réglages, horaire de 7h00, écran allumé
- `sw.js` : fonctionnement hors ligne
