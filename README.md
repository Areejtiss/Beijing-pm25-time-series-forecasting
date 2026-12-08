# Prévoir la pollution PM2.5 à Pékin — station Dongsi (2013-2017)

*Multi-horizon forecasting (1–7 days) of daily PM2.5 air pollution at Beijing's Dongsi station (2013–2017)
comparing econometric models (SARIMA, VAR, GARCH), recurrent networks (LSTM, GRU), a hybrid approach, and
Prophet in R and Python, including a critical LLM audit.*

![R](https://img.shields.io/badge/R-4.6-276DC3?logo=r&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.14-3776AB?logo=python&logoColor=white)
![Jupyter](https://img.shields.io/badge/Jupyter-noyau%20R%20%2B%20Python-F37626?logo=jupyter&logoColor=white)
![Données](https://img.shields.io/badge/donn%C3%A9es-UCI%20n%C2%B0%20501-2E7D32)

Mini-projet du cours **Séries Temporelles pour Data Science & IA** (TEK-UP, 2026).
**Langage principal : R** — l'étude est répliquée en Python pour vérifier les résultats.

---

## Sommaire

- [La question et la réponse](#la-question-et-la-réponse)
- [Le workflow](#le-workflow)
- [Les données](#les-données)
- [La démarche, étape par étape](#la-démarche-étape-par-étape)
- [Les résultats](#les-résultats)
- [Lancer le projet](#lancer-le-projet)
- [Structure du dépôt](#structure-du-dépôt)
- [Limites](#limites)
- [Auteurs](#auteurs)

---

## La question et la réponse

**Peut-on prévoir la concentration en particules fines PM2.5 de 1 à 7 jours à l'avance, et quel modèle offre
le meilleur compromis entre précision, interprétabilité et coût ?**

- **Tous les modèles battent nettement une prévision naïve** (« demain = aujourd'hui ») : RMSE de 110 à 117 µg/m³
  contre 132.
- **Mais ils se valent entre eux** : environ 6 % d'écart entre le meilleur et le moins bon.
- **Le VAR(2) est le meilleur compromis** : le plus précis à 1 jour, interprétable, avec des intervalles de
  prévision, et presque gratuit à calculer.
- **La vraie limite est la météo à venir**, qu'aucun modèle ne connaît : la prévisibilité s'épuise après 2 à 3 jours.

## Le workflow

![Workflow du projet](presentation/workflow.png)

Chaque étape est **justifiée par un test ou un diagnostic** : transformation (asymétrie), ordre de
différenciation (ADF et KPSS croisés), ordres ARMA (ACF/PACF puis recherche automatique), ordre du VAR (critères
d'information), modélisation de la variance (test ARCH-LM).

## Les données

| | |
|---|---|
| **Source** | [UCI Machine Learning Repository, jeu n° 501](https://archive.ics.uci.edu/dataset/501/beijing+multi+site+air+quality+data) — *Beijing Multi-Site Air Quality* (Zhang et al., 2017) |
| **Station** | Dongsi (centre-ville de Pékin) |
| **Période** | 1er mars 2013 → 28 février 2017, mesures horaires (35 064 heures) |
| **Variables** | PM2.5 (cible), point de rosée (DEWP), pression (PRES), vitesse du vent (WSPM) |
| **Préparation** | moyennes journalières (1 461 jours), jour rejeté si moins de 18 h mesurées (2,3 %), interpolation |
| **Découpage** | chronologique : 1 314 jours d'apprentissage, **147 jours de test (hiver 2016-2017)** |

Le notebook télécharge lui-même l'archive UCI (avec une copie en cache) : le projet s'exécute sur une machine vierge.

![Série PM2.5](figures/01_pm25_serie.png)

## La démarche, étape par étape

### 1. Exploration

- Distribution très asymétrique (asymétrie 1,82) → **transformation logarithmique** (asymétrie −0,45).
- La saison joue surtout sur la **variabilité** : l'hiver alterne épisodes extrêmes et journées très propres.
- Tendance en **baisse d'environ 25 %** jusqu'à fin 2015 (compatible avec le plan anti-pollution de 2013, non démontré).
- 11 valeurs aberrantes (journées de vent du nord) détectées par boxplot glissant sur 31 jours, **conservées**.

![Décomposition STL](figures/05_stl.png)

### 2. Stationnarité

ADF rejette la racine unitaire, KPSS ne rejette pas la stationnarité autour d'une tendance → **d = 0**, la
tendance entre dans le modèle comme variable exogène (différencier provoquerait une sur-différenciation).

### 3. Modèles classiques

| Modèle | Package R | Résultat clé |
|---|---|---|
| **SARIMA** | `forecast` | AR(2) + tendance + 2 paires de Fourier ; résidus blancs mais non normaux, effet ARCH |
| **VAR** | `vars` | ordre 2 choisi par les 4 critères ; **le vent et la pression précèdent la PM2.5** (Granger, p < 0,001) |
| **Johansen** | `urca` | rang plein → séries stationnaires → **pas de VECM** (résultat négatif assumé) |
| **GARCH(1,1)-Student** | `rugarch` | persistance **α + β = 0,99** ; volatilité maximale chaque hiver |

![Volatilité conditionnelle GARCH](figures/09_volatilite_garch.png)

### 4. Modèles avancés

- **LSTM et GRU** programmés en R avec `torch` : fenêtre de 14 jours → 7 jours prévus, une couche de 32 neurones,
  dropout, arrêt anticipé, validation **walk-forward** (5 plis de 60 jours).
- **Hybride SARIMA + LSTM** (Zhang, 2003) : le LSTM apprend les erreurs du SARIMA.
- **Prophet** : tendance, saisons et jours fériés chinois.

### 5. Évaluation

141 origines de prévision glissantes sur le test, horizon 7 jours, métriques MSE / RMSE / MAE / MAPE et
**test de Diebold-Mariano** (variance de Newey-West, correction de Harvey).

## Les résultats

| Modèle | RMSE (1 à 7 j) | RMSE à 1 jour | MAE | MAPE (%) |
|---|---:|---:|---:|---:|
| GRU | 110,2 | 91,4 | 73,6 | 81,5 |
| LSTM | 111,2 | 98,1 | 74,1 | 80,7 |
| **VAR(2)** | **113,6** | **90,6** | **74,8** | **73,5** |
| Hybride SARIMA + LSTM | 115,3 | 97,6 | 76,3 | 74,1 |
| SARIMA | 115,6 | 98,2 | 76,4 | 73,7 |
| Prophet | 116,7 | 116,7 | 78,0 | 76,1 |
| Prévision naïve | 132,2 | 94,3 | 99,0 | 170,8 |

*Erreurs en µg/m³ sur l'hiver 2016-2017 (résultats du notebook R).*

![RMSE selon l'horizon](figures/11_rmse_horizon.png)

**Lecture.**

- À 1 jour, la persistance est difficile à battre ; le **VAR** fait le mieux (90,6).
- De 2 à 7 jours, les modèles apportent une vraie valeur en revenant vers le niveau moyen de la saison.
- Au-delà de 3 jours, toutes les erreurs plafonnent.
- Diebold-Mariano : tous les modèles battent la prévision naïve, mais des écarts d'1 µg/m³ ressortent
  « significatifs » car les modèles se trompent les mêmes jours. Significatif ne veut pas dire important.

**Audit critique d'un LLM.** Trois prompts ont été soumis à un LLM sans aucun contexte sur le projet. Il retrouve
l'essentiel de la démarche (log, d = 0, pas de VECM, GARCH-Student), mais affirme aussi des chiffres approximatifs
et des faits non étayés. Détail dans [`annexes/llm_prompts.md`](annexes/llm_prompts.md) et la section 8 du rapport.

## Lancer le projet

### Version R (principale)

Prérequis : R ≥ 4.6 et les packages `forecast`, `tseries`, `urca`, `vars`, `rugarch`, `FinTS`, `lmtest`,
`moments`, `torch`, `prophet`, `rmarkdown` (installés automatiquement au premier lancement s'ils manquent).

```bash
Rscript -e "rmarkdown::render('notebook_R.Rmd')"
```

Cela exécute toute l'étude (environ 15 minutes) et produit `notebook_R.html` et les figures de `figures/`.

### Version R dans Jupyter

```bash
python -m venv venv
venv\Scripts\activate            # Windows (sous Linux / macOS : source venv/bin/activate)
pip install -r requirements.txt
Rscript -e "install.packages('IRkernel'); IRkernel::installspec(name = 'ir')"
jupyter notebook notebook_R.ipynb
```

`notebook_R.ipynb` est généré depuis `notebook_R.Rmd` (la source) par `outils/rmd_vers_ipynb.py`.

### Réplication Python

```bash
pip install -r requirements.txt
jupyter notebook notebook_python.ipynb
```

Les graines aléatoires sont fixées à 42 : les résultats sont reproductibles.

## Structure du dépôt

```
.
├── notebook_R.Rmd          # étude complète en R (source principale)
├── notebook_R.html         # rendu du notebook R, avec tous les résultats
├── notebook_R.ipynb        # version Jupyter du notebook R (noyau R)
├── notebook_python.ipynb   # réplication Python
├── requirements.txt        # versions exactes des packages Python
├── figures/                # figures produites par le notebook R (utilisées par le rapport)
├── figures_python/         # figures de la réplication Python
├── rapport/                # rapport final (.docx, .pdf) et son script de génération
├── annexes/                # prompts, réponses intégrales du LLM et grille de comparaison
├── notes_limites.md        # discussion détaillée des limites
├── outils/                 # conversion du .Rmd en notebook Jupyter
├── presentation/           # speech de soutenance et schéma du workflow
└── guide/                  # guide de révision de l'équipe
```

Le rapport complet : [`rapport/rapport_PM25_Dongsi.pdf`](rapport/rapport_PM25_Dongsi.pdf).

## Limites

- **Un seul hiver de test** et **une seule station** : le classement des modèles pourrait changer ailleurs.
- **Moyennes journalières** : les pics horaires, importants pour la santé, sont lissés.
- **Pas de météo prévue en entrée** : c'est la principale piste d'amélioration.
- Les réseaux de neurones dépendent de l'initialisation et ne fournissent pas d'intervalles de prévision.

## Auteurs

**Arij Tiss** · **Achraf Gharbi** · **Iyed Ouerghi** — encadrement : A. Dhouibi (TEK-UP, 2026).

## Références

- Zhang, S. et al. (2017). Cautionary tales on air-quality improvement in Beijing. *Proc. R. Soc. A*, 473(2205).
- Zhang, G. P. (2003). Time series forecasting using a hybrid ARIMA and neural network model. *Neurocomputing*, 50, 159-175.
- Diebold, F. X., Mariano, R. S. (1995). Comparing predictive accuracy. *JBES*, 13(3), 253-263.
- Hyndman, R. J., Athanasopoulos, G. (2021). *Forecasting: Principles and Practice* (3e éd.). OTexts.
