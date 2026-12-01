# Discussion critique — limites (section 8.4)

Série : PM2.5 journalière, station Dongsi (Pékin), mars 2013 – février 2017.
Train : 1 314 jours (mars 2013 → 4 oct. 2016) ; test : 147 jours (5 oct. 2016 → 28 févr. 2017).
Chiffres issus du notebook principal en R (`notebook_R.Rmd`) ; la réplication Python donne des résultats concordants.

## 1. Limites liées aux données

- **Une seule station, un seul polluant cible.** Dongsi est une station urbaine centrale. Rien ne garantit que les
  conclusions s'appliquent aux stations périurbaines (Dingling, Huairou), où la pollution est plus faible.
- **Agrégation journalière.** La moyenne sur 24 h efface le cycle intra-journalier (pics du soir, chauffage nocturne) et
  lisse les pics horaires, qui comptent pour la santé. La règle « ≥ 18 h mesurées » écarte 2,3 % des jours pour PM2.5.
  Ces jours sont interpolés linéairement : cela sous-estime la variabilité des jours concernés.
- **Seulement ~3,6 cycles annuels.** C'est trop peu pour estimer une saison annuelle jour par jour (la composante STL à
  période 365 absorbe du bruit). D'où l'usage de 2 paires de Fourier : la forme de la saison est **imposée lisse**,
  donc les fêtes à date mobile (Nouvel An chinois) ne sont pas captées.
- **Test = un seul hiver.** Les 147 jours de test couvrent uniquement la saison de chauffage (moyenne 111 µg/m³ contre
  83 sur le train). Les métriques décrivent donc la performance **en hiver**. Le classement des modèles pourrait changer
  sur un test estival ou sur un autre hiver (la validation croisée des RNN montre des RMSE de 40 en été à 115 en hiver).

## 2. Hypothèses violées

| Modèle | Hypothèse | Diagnostic | Conséquence |
|---|---|---|---|
| SARIMA | Résidus normaux | Jarque-Bera p < 0,001 (asymétrie −0,76) | IC gaussiens approximatifs : couverture 93,1 % au lieu de 95 % |
| SARIMA, VAR | Variance constante | ARCH-LM p = 0,009 (SARIMA), 0,03 (VAR) | Intervalles trop étroits en hiver, trop larges en été |
| VAR | Normalité multivariée | JB multivarié p < 0,001 | Tests de Granger asymptotiques, à lire avec prudence |
| GARCH | Dynamique de variance stationnaire | α + β = 0,99, proche de la racine unitaire (IGARCH) | La « persistance » est peut-être une saison de la variance mal spécifiée |
| Tous | Relation stable dans le temps | Tendance −25 % puis remontée en 2016 | Une rupture (politique anti-pollution) n'est pas modélisée explicitement |

## 3. Limites méthodologiques

- **Pas de météo future.** Le principal moteur des épisodes de smog est la météo à venir (vent, inversion
  thermique). Aucun modèle n'y a accès : ils extrapolent le passé. En pratique, un vrai système d'alerte utiliserait
  les **prévisions** météo comme exogènes. C'est la principale piste d'amélioration.
- **Pas de ré-estimation glissante.** Les paramètres sont estimés une fois sur le train puis appliqués au test. Une
  ré-estimation à chaque origine serait plus réaliste, mais plus coûteuse.
- **Cointégration : résultat négatif.** Johansen donne un rang plein, donc les séries sont I(0). Le VECM n'est **pas**
  justifié. Ce n'est pas un échec de la méthode : c'est la conclusion correcte sur ces données.
- **Diebold-Mariano.** Presque toutes les différences sont « significatives », y compris des écarts de 0,5 µg/m³.
  Les prévisions des modèles sont très corrélées, donc la variance de la différence de pertes est faible. La
  significativité statistique n'est pas une significativité pratique. De plus, les 141 origines se chevauchent et
  ne couvrent qu'un hiver.
- **Instabilité des réseaux.** Les résultats LSTM/GRU dépendent de la graine (fixée à 42 pour la reproductibilité),
  du découpage de validation et de l'arrêt anticipé. L'écart-type de la RMSE en validation croisée (≈ 32) est du même
  ordre que l'écart entre les meilleurs et les pires modèles.
- **Hybride.** Gain de 36 % sur la validation (été), quasi nul sur le test (hiver) : la correction apprise ne se
  transfère pas d'un régime saisonnier à l'autre.
- **Pas d'intervalles pour les RNN.** Une estimation de l'incertitude (MC-dropout, régression quantile) serait
  nécessaire pour un usage opérationnel.

## 4. IA générative pour l'analyse de séries temporelles (réflexion générale)

> À compléter avec ce que **vous** avez observé lors de la section 5 (annexes/llm_prompts.md).

**Avantages**
- Gain de temps sur le code standard : boucles de prévision, tableaux, graphiques, syntaxe des packages R/Python.
- Bonne aide à la vulgarisation, pour reformuler un résultat technique pour un décideur.
- Utile comme « liste de contrôle » : il rappelle les tests à faire (ADF + KPSS, Ljung-Box, ARCH-LM).

**Inconvénients et risques observés ou attendus**
- **Aucun accès aux données.** Un LLM ne calcule rien. S'il donne une p-value ou une RMSE sans l'avoir reçue, elle
  est inventée.
- **Biais vers les recettes générales.** Il tend à recommander la différenciation (d = 1) ou un LSTM « par défaut »,
  même quand les diagnostics disent l'inverse (ici d = 0, et le VAR est le meilleur compromis).
- **Confusion causalité / corrélation.** Il présente facilement Granger comme une causalité réelle, ou attribue la
  baisse de 2013–2015 à la politique publique sans preuve.
- **Erreurs subtiles dans le code.** Pendant ce projet, plusieurs erreurs plausibles mais fausses ont dû être
  corrigées : STL robuste qui déclarait 45 % des jours aberrants, test de Granger bivarié qui ignorait la saison
  commune (toutes les p-values à 0), degrés de liberté du Ljung-Box mal calculés en R. Aucune ne fait planter le
  code : seul un œil critique sur les **résultats** les révèle.
- **Domaine environnemental.** Des recommandations sanitaires (alertes, restrictions de circulation) fondées sur
  un modèle à MAPE ~75 % engagent des décisions publiques. Le LLM a tendance à sur-affirmer la fiabilité.
