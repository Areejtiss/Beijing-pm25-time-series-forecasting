# Annexe — Section 5 : IA générative et LLM

**LLM utilisé :** Claude Opus 5.5 (Anthropic), interrogé par trois agents Claude Code distincts, chacun sans
aucun contexte du projet (équivalent d'une conversation neuve), sans outil ni accès aux fichiers — **Date :** 29/11/2026
**Règle :** chaque prompt est envoyé dans une **nouvelle conversation**, sans autre contexte. Les réponses sont
collées **intégralement**, sans retouche.

---

## Étape 0 — Mon interprétation experte (à rédiger AVANT de solliciter le LLM)

> À écrire avec vos propres mots, à partir des résultats du notebook. 10 à 15 lignes suffisent. Questions guides :
> - Quel est le meilleur modèle pour prévoir PM2.5 à 7 jours, et pourquoi pas simplement celui à la plus petite RMSE ?
> - Que signifie physiquement la causalité de Granger vent/pression → PM2.5 ?
> - Que dit le GARCH sur l'hiver pékinois ?
> - Pourquoi pas de VECM ?
> - Quelle est la principale limite des prévisions ?

*Rédigée le 29/11/2026, avant toute consultation du LLM des prompts 1 à 3. Rédaction assistée par IA
(Claude Code, qui avait accès aux résultats du notebook), relue par l'équipe — voir la section 8.5 du rapport.*

**Meilleur modèle.** Pour prévoir la PM2.5 de 1 à 7 jours, nous retenons le **VAR(2)**, même si le GRU a la plus
petite RMSE (110,2 contre 113,6 µg/m³). L'écart n'est que de 3 %, alors que le VAR est le plus précis à un jour
(90,6), l'horizon le plus utile pour une alerte. Il est aussi interprétable (rôle explicite du vent et de la
pression), fournit des intervalles de prévision et ne dépend pas d'une initialisation aléatoire.

**Granger.** Le vent et la pression des jours précédents améliorent la prévision de la pollution (p < 0,001), et
pas l'inverse. Physiquement, le vent disperse les particules et les variations de pression accompagnent l'arrivée
d'une nouvelle masse d'air ; une situation stagnante favorise au contraire l'accumulation. Il s'agit toutefois
d'un gain de prévisibilité, pas d'une preuve de causalité physique.

**GARCH.** L'hiver pékinois n'est pas seulement plus pollué : il est surtout plus **instable**, avec une
alternance d'épisodes extrêmes et de journées propres. La volatilité est très persistante (α + β = 0,99) et
culmine en décembre-janvier. Les prévisions d'hiver sont donc moins fiables, et leurs intervalles devraient être
élargis.

**VECM.** Nous n'en estimons pas : le test de Johansen donne un rang plein, ce qui signifie que les séries
météorologiques sont stationnaires. Il n'existe pas de relation de long terme entre séries I(1) à modéliser.

**Principale limite.** L'information disponible : aucun modèle ne connaît la météo à venir. La prévisibilité
s'épuise après 2 à 3 jours, et l'erreur reste élevée (MAPE d'environ 75 %) sur un test qui ne couvre qu'un hiver.

---

## Prompt 1 — Hypothèses de modèles à partir des statistiques descriptives

```
Je travaille sur une série temporelle journalière de concentration en particules fines PM2.5 (µg/m³)
mesurée à la station Dongsi (Pékin), de mars 2013 à octobre 2016 (1 314 jours, échantillon d'apprentissage).
Je dispose aussi de variables météo journalières : point de rosée (DEWP), pression (PRES), vitesse du vent (WSPM).

Statistiques descriptives de PM2.5 :
- moyenne 83,2 ; médiane 65,6 ; écart-type 69,0 ; variance 4 762 ; min 3,0 ; max 567,4
- skewness 1,82 ; kurtosis en excès 5,1
- moyenne hiver (nov.-févr.) 96,3 ; moyenne été (juin-août) 71,0
Après transformation log : moyenne 4,08 ; écart-type 0,89 ; skewness −0,45 ; kurtosis en excès −0,06.

Tests de stationnarité :
- log(PM2.5) : ADF p < 0,01 ; KPSS (niveau) p = 0,01 ; KPSS (tendance) p > 0,10
- DEWP : ADF p = 0,52 ; KPSS (tendance) p < 0,01
- PRES : ADF p = 0,24 ; KPSS (niveau) p = 0,047 ; KPSS (tendance) p < 0,01
- Différences premières de DEWP et PRES : ADF p < 0,01, KPSS p > 0,10

En tant qu'expert en économétrie des séries temporelles, propose des hypothèses de modèles à tester
(type de transformation, ordre de différenciation, modèles univariés et multivariés, modélisation de la
variance, approches d'apprentissage profond). Justifie chaque hypothèse à partir de ces statistiques.
```

**Réponse intégrale du LLM :**

> # Hypothèses de modélisation pour log(PM2.5) à Dongsi (2013-2016)
>
> ## 1. Transformation
>
> **H1 : utiliser le log, ou une Box-Cox avec λ entre 0 et 0,25**
> - La série brute est très asymétrique à droite. La moyenne (83,2) dépasse nettement la médiane (65,6). La skewness vaut 1,82, le kurtosis en excès 5,1 et le maximum (567) se situe à environ 7 écarts-types de la moyenne. Une modélisation gaussienne en niveau donnerait des intervalles de prévision faux, symétriques et parfois négatifs.
> - La moyenne d'hiver (96) est plus élevée que celle d'été (71). La dispersion augmente très probablement avec le niveau, ce qui est typique d'un processus multiplicatif. Le log stabilise ce type de variance.
> - Le log donne une distribution quasi gaussienne : skewness −0,45 et kurtosis −0,06. La série est strictement positive (min = 3), donc le log ne pose pas de problème.
> - La légère asymétrie négative après log indique qu'il corrige un peu trop. Une Box-Cox avec λ estimé (Guerrero, ou maximum de vraisemblance) autour de 0,1 à 0,2 mérite d'être comparée au log.
> - Pour revenir au niveau, il faut corriger le biais : exp(μ̂ + σ̂²/2). La moyenne log-normale implicite vaut exp(4,08 + 0,89²/2) ≈ 88. Elle est proche de 83,2, ce qui confirme que l'hypothèse log-normale est raisonnable.
>
> ## 2. Ordre d'intégration
>
> **H2 : log(PM2.5) est I(0), donc d = 0, avec éventuellement une composante déterministe**
> - L'ADF rejette la racine unitaire (p < 0,01). Le KPSS en tendance ne rejette pas la stationnarité (p > 0,10). La série est donc stationnaire autour d'une tendance déterministe.
> - Le rejet du KPSS en niveau (p = 0,01, borne de la table) s'explique par une tendance, probablement la baisse de la pollution à Pékin sur 2013-2016 liée aux politiques publiques. Il peut aussi venir du cycle annuel mal capté.
> - Il ne faut donc pas différencier. Une différence première créerait une racine unitaire MA (sur-différenciation) et ferait perdre le niveau moyen.
> - À tester : une tendance linéaire, puis un modèle avec seulement un cycle saisonnier. On garde la tendance si elle reste significative une fois la saisonnalité modélisée.
>
> **H2 bis : mémoire longue (ARFIMA, 0 < d < 0,5)**
> - Un ADF et un KPSS qui rejettent tous les deux (en niveau) est un signal classique de mémoire longue.
> - À tester : estimer d par GPH ou Whittle local, puis comparer un ARFIMA à un ARMA de même parcimonie.
>
> **H3 : DEWP et PRES sont probablement stationnaires autour d'un cycle annuel, pas réellement I(1)**
> - Les tests les classent I(1) : ADF non rejeté, KPSS en tendance rejeté. Leurs différences premières sont I(0).
> - Physiquement, point de rosée et pression suivent un cycle annuel très marqué. Sur à peine 3,6 cycles, ce cycle ressemble à une forte persistance, et l'ADF manque de puissance face à une saisonnalité déterministe non modélisée.
> - Test décisif : retirer des termes de Fourier annuels de DEWP et PRES, puis refaire ADF et KPSS sur les résidus.
>   - Si ces résidus sont stationnaires, on garde les niveaux désaisonnalisés. C'est préférable, car l'humidité absolue est un facteur physique de formation des aérosols secondaires.
>   - Sinon, on utilise ΔDEWP et ΔPRES.
> - Pour WSPM, aucun test n'est donné. Il faut le faire. La vitesse du vent est en général I(0) et asymétrique, donc log(WSPM) ou √WSPM sont à envisager.
>
> **Point de vigilance : la régression déséquilibrée.** Régresser une variable I(0) (log PM2.5) sur des I(1) en niveau est mal spécifié. Trois options :
> - différencier les exogènes ;
> - les désaisonnaliser (cf. H3) ;
> - passer par un ARDL avec bounds test de Pesaran-Shin-Smith, conçu pour mélanger des I(0) et des I(1) sans trancher l'ordre d'intégration (voir H7).
>
> ## 3. Saisonnalité
>
> **H4 : cycle annuel en termes de Fourier, cycle hebdomadaire à tester**
> - L'écart hiver-été (≈ 25 µg/m³) est réel mais modeste face à l'écart-type de 69. La variabilité est donc dominée par des épisodes de quelques jours liés à la météo, plus que par la saison.
> - Une SARIMA avec s = 365 n'est pas utilisable : trop de paramètres, et s'il fallait différencier saisonnièrement on perdrait un an sur 3,6. On préfère une régression harmonique sur sin/cos(2πkt/365,25), avec k = 1…K choisi par AIC (K = 1 à 4 en général).
> - Cycle hebdomadaire (trafic, activité) : à tester par des indicatrices de jour ou un SAR(1) de période 7. L'effet est souvent faible pour les PM2.5 à Pékin, mais il se teste facilement.
> - Alternative automatique : TBATS, qui gère plusieurs saisonnalités et une Box-Cox intégrée.
>
> ## 4. Modèles univariés (références à battre)
>
> **H5 : ARMA(p, q) sur log(PM2.5) avec Fourier et éventuellement une tendance**
> - L'ordre se choisit avec l'ACF et la PACF des résidus de la régression harmonique, puis par AIC/BIC.
> - On s'attend à une forte autocorrélation d'ordre 1 à 3 (épisodes de plusieurs jours), donc à un AR(1) à AR(3), ou un ARMA(1,1).
> - Diagnostics : Ljung-Box sur les résidus et sur les résidus au carré.
> - Références naïves à inclure : persistance (ŷ_{t+1} = y_t), moyenne saisonnière, moyenne historique.
>
> **H6 : non-linéarité et changements de régime (SETAR, Markov-switching)**
> - La dynamique des PM2.5 à Pékin suit souvent un profil « en dents de scie » : accumulation lente par temps stagnant, puis nettoyage brutal par un front froid de nord. Ce mécanisme est intrinsèquement non linéaire et asymétrique.
> - Le kurtosis élevé de la série brute est cohérent avec ce mélange de régimes.
> - À tester :
>   - test BDS ou test de Tsay sur les résidus ARMA ;
>   - modèle à seuil (SETAR, ou TAR avec WSPM comme variable de seuil) ;
>   - Markov-switching AR à 2 régimes, « accumulation » et « dispersion ».
>
> ## 5. Modèles multivariés
>
> **H7 : régression dynamique ou ARDL, avec la météo en exogène**
> - Le modèle de base est log PM_t = β₀ + Fourier + Σ φ_i log PM_{t−i} + Σ_j (γ_j ΔDEWP_{t−j} + δ_j ΔPRES_{t−j} + θ_j WSPM_{t−j}) + ε_t. On peut aussi l'écrire en ARIMAX, c'est-à-dire une régression avec erreurs ARMA.
> - Signes attendus :
>   - DEWP > 0 : l'air humide favorise la formation d'aérosols secondaires et accompagne les flux de sud ;
>   - PRES < 0 sur la variation (une hausse de pression accompagne l'arrivée d'un anticyclone sec de nord) ;
>   - WSPM < 0, par dispersion.
> - L'ARDL avec bounds test est la spécification la plus défendable vu les ordres d'intégration mixtes. Il donne en plus des effets de court et de long terme.
> - Point crucial pour la prévision : la météo de t n'est pas connue en t−1. Il faut soit utiliser seulement des retards, soit prévoir conditionnellement à des prévisions météo (scénarios). Les performances hors échantillon doivent l'indiquer clairement.
>
> **H8 : VAR ou VARX, causalité de Granger et fonctions de réponse**
> - On estime un VAR sur (log PM, ΔDEWP, ΔPRES, WSPM), avec l'ordre choisi par AIC/BIC.
> - Le VAR sert à tester la causalité de Granger de la météo vers les PM2.5 et à tracer les fonctions de réponse, par exemple à un choc de vent.
> - Une rétroaction PM vers météo est physiquement peu plausible à l'échelle d'une station, même si l'effet radiatif des aérosols existe. Si les tests de Granger ne détectent pas cette rétroaction, un VARX (météo exogène) est plus parcimonieux et plus cohérent.
>
> **H9 : relation de long terme entre DEWP et PRES (VECM), seulement si H3 conclut à I(1)**
> - Si DEWP et PRES sont jugés I(1), le test de Johansen permet de chercher une cointégration entre eux.
> - Un VECM incluant log PM n'a pas de sens si log PM est I(0) : il n'y a pas de cointégration au sens strict avec une variable stationnaire.
> - Je considère cette hypothèse secondaire.
>
> ## 6. Modélisation de la variance
>
> **H10 : hétéroscédasticité conditionnelle (ARCH/GARCH) dans les résidus**
> - Le log stabilise la variance non conditionnelle, mais la volatilité arrive probablement par grappes : les épisodes d'hiver alternent des jours très pollués et des jours propres.
> - On commence par un test ARCH-LM d'Engle et un Ljung-Box sur ε̂² des résidus de H5 ou H7.
> - Si l'effet est détecté :
>   - GARCH(1,1) en première intention ;
>   - EGARCH ou GJR-GARCH pour capter l'asymétrie. Les chutes brutales (nettoyage par le vent) et les hausses graduelles n'ont pas le même effet sur la volatilité.
> - Innovations : une Student-t ou une t asymétrique si les résidus gardent des queues épaisses. Les résidus d'un modèle de moyenne peuvent être plus leptokurtiques que la série log elle-même.
>
> **H11 : variance saisonnière déterministe**
> - On peut aussi modéliser σ²_t en fonction des termes de Fourier, ou ajouter des Fourier dans l'équation GARCH.
> - Cette piste se justifie si la variance d'hiver est nettement supérieure à celle d'été, à vérifier par des écarts-types par saison et un test de Levene.
>
> ## 7. Apprentissage profond
>
> **H12 : LSTM ou GRU parcimonieux, et réseaux convolutifs temporels (TCN, CNN 1D)**
> - Justification : capter les non-linéarités et interactions de H6, comme l'effet du vent qui dépend de l'humidité ou de la saison, sans les spécifier à la main.
> - Contrainte forte : 1 314 observations, c'est très peu pour l'apprentissage profond. Il faut donc :
>   - une architecture réduite (1 couche, 16 à 64 unités) ;
>   - du dropout et un arrêt anticipé ;
>   - une fenêtre d'entrée de 7 à 30 jours ;
>   - une cible en log, comme en H1 ;
>   - une validation glissante strictement chronologique, sans mélange aléatoire.
> - Entrées : retards de log PM, météo (niveau désaisonnalisé ou différences, cf. H3), termes de Fourier, jour de la semaine.
>
> **H13 : modèle hybride ARIMA(X) + réseau de neurones sur les résidus (type Zhang 2003)**
> - Le modèle linéaire capte la persistance et la saisonnalité, et le réseau modélise la non-linéarité restante.
> - C'est souvent plus robuste qu'un réseau seul sur un petit échantillon.
> - Comme référence non profonde, ajouter un gradient boosting (XGBoost ou LightGBM) sur les mêmes variables. Il est souvent très compétitif sur ce volume de données.
>
> ## 8. Protocole de comparaison commun
>
> - Évaluation hors échantillon par origine glissante, à des horizons de 1, 3 et 7 jours.
> - Métriques calculées sur l'échelle d'origine, après correction du biais de retransformation : RMSE et MAE. Ajouter le CRPS ou la couverture des intervalles pour les modèles avec GARCH.
> - Test de Diebold-Mariano pour comparer les modèles deux à deux.
> - La parcimonie compte : un ARX bien spécifié bat souvent un LSTM à cette taille d'échantillon. Il faut le démontrer, pas le supposer.
>
> **Ordre de priorité suggéré :**
> 1. H1, H2 et H4 (fondations) ;
> 2. H5, la référence univariée ;
> 3. H7, la régression dynamique ou l'ARDL, qui devrait apporter le plus gros gain grâce au vent et à l'humidité ;
> 4. H10 sur les résidus ;
> 5. H6, H12 et H13 en extension non linéaire.

---

## Prompt 2 — Vulgarisation des résultats pour un décideur

```
Voici les résultats d'une étude de prévision de la pollution aux particules fines PM2.5 à Pékin
(station Dongsi), prévision de 1 à 7 jours à l'avance, évaluée sur l'hiver 2016-2017 (141 prévisions) :

Erreur moyenne (RMSE, µg/m³) / erreur relative moyenne (MAPE) :
- GRU (réseau de neurones) : 110,2 / 82 %
- LSTM (réseau de neurones) : 111,2 / 81 %
- VAR(2) (modèle multivarié pollution + météo) : 113,6 / 73,5 %
- Hybride SARIMA + LSTM : 115,3 / 74 %
- SARIMA : 115,6 / 74 %
- Prophet : 116,7 / 76 %
- Prévision naïve (« demain = aujourd'hui ») : 132,2 / 171 %
Test de Diebold-Mariano : tous les modèles battent significativement la prévision naïve (p < 0,001) ;
SARIMA et Prophet ne sont pas significativement différents (p = 0,45).

Autres résultats :
- Causalité de Granger : le vent et la pression des jours précédents améliorent la prévision de PM2.5 (p < 0,001).
- Modèle GARCH : la variabilité de la pollution est très persistante (alpha + beta = 0,99), avec un pic
  de volatilité en décembre 2014 – janvier 2015.
- Intervalle de prévision à 95 % du SARIMA : contient la valeur réelle dans 93,1 % des cas.

Explique ces résultats de façon simple et rigoureuse à un décideur public non statisticien
(responsable de la qualité de l'air de la ville), en une page maximum.
```

**Réponse intégrale du LLM :**

> **Note : prévoir la pollution aux particules fines (PM2.5) à Dongsi, de 1 à 7 jours à l'avance**
>
> **1. Le message principal**
> Les modèles testés prévoient mieux que la méthode la plus simple, qui consiste à dire que demain ressemblera à aujourd'hui. Ils réduisent l'erreur d'environ 13 à 17 %, et ce gain est statistiquement solide : il n'est pas dû au hasard. Mais **l'erreur reste élevée**. Elle est en moyenne d'environ 110 µg/m³, soit un ordre de grandeur comparable aux niveaux mesurés en hiver à Pékin. Exprimée en pourcentage, elle tourne autour de 75 à 80 % de la valeur réelle. Ces outils indiquent bien la tendance et les épisodes probables. Ils ne donnent pas un chiffre précis plusieurs jours à l'avance.
>
> **2. Quel modèle choisir ?**
> - Les écarts entre modèles sont **faibles** : de 110 à 117 µg/m³ selon le modèle. Le test réalisé montre que tous les modèles battent la méthode simple. Il ne montre pas que les réseaux de neurones (GRU, LSTM) battent nettement les méthodes classiques. SARIMA et Prophet, par exemple, sont statistiquement équivalents.
> - Les deux façons de mesurer l'erreur ne donnent pas le même classement :
>   - Les réseaux de neurones font les plus petites erreurs « en valeur absolue ». Cette mesure pénalise fortement les grosses erreurs, donc ils se trompent un peu moins lors des pics.
>   - Le modèle VAR, qui combine pollution et météo, fait la plus petite erreur « relative ». Il se trompe moins en proportion, notamment les jours peu pollués.
> - Le modèle hybride (SARIMA + LSTM) est plus complexe, mais il **n'apporte rien**.
> - **En pratique** : un modèle simple et explicable (SARIMA ou VAR) fait presque aussi bien qu'un réseau de neurones. Il coûte moins cher à faire tourner et il est plus facile à justifier publiquement.
>
> **3. La météo est un levier de prévision**
> Le vent et la pression atmosphérique des jours précédents améliorent nettement la prévision. Cela confirme ce que l'on sait : le vent disperse les particules, et les situations de haute pression les bloquent au sol. Ce résultat montre que la météo **aide à prévoir**. Il ne mesure pas, à lui seul, une relation de cause à effet. **Recommandation** : brancher les prévisions météorologiques officielles sur le système de prévision de la pollution.
>
> **4. L'incertitude n'est pas constante**
> Les périodes agitées, avec de fortes variations d'un jour à l'autre, **durent longtemps** une fois installées. L'hiver 2014-2015 en a été le pic. Concrètement, quand la pollution devient instable, il faut s'attendre à ce que l'incertitude reste forte pendant des semaines et adapter la vigilance en conséquence.
>
> **5. Les fourchettes de prévision sont fiables**
> En plus d'un chiffre, le modèle SARIMA donne une fourchette censée contenir la vraie valeur 95 fois sur 100. Elle l'a contenue 93 fois sur 100. C'est très proche de l'objectif, avec une légère tendance à l'optimisme. **C'est l'information la plus utile pour décider.** Il vaut mieux raisonner sur une phrase du type « il y a X % de risque de dépasser le seuil d'alerte » que sur une valeur unique.
>
> **6. Limites à garder en tête**
> - L'évaluation porte sur **un seul hiver** (141 prévisions) et une seule station. Il faut la confirmer sur d'autres années et d'autres sites.
> - La précision diminue à mesure qu'on prévoit plus loin dans le temps. La prévision à 1 ou 2 jours est nettement plus fiable que celle à 7 jours.
>
> **En résumé pour l'action**
> - Utiliser un modèle simple, nourri par la météo.
> - Communiquer sous forme de fourchettes et de probabilités de dépasser le seuil d'alerte.
> - Déclencher les mesures à court terme (1 à 3 jours).
> - Utiliser l'horizon de 7 jours seulement comme pré-alerte.

---

## Prompt 3 — Recommandations de gestion et leurs limites

```
À partir des résultats suivants (prévision de PM2.5 à 1-7 jours à Pékin, erreur moyenne ~110-115 µg/m³
en hiver, soit ~75 % d'erreur relative ; le vent et la pression sont les meilleurs prédicteurs ;
la pollution est beaucoup plus volatile en hiver), formule des recommandations de gestion pour les
autorités (anticipation des pics de pollution, alertes sanitaires, mesures temporaires).

Pour CHAQUE recommandation, indique explicitement :
1. ses limites et les risques liés à l'incertitude des prévisions ;
2. ce qui pourrait la rendre erronée ou contre-productive.
```

**Réponse intégrale du LLM :**

> ## Préalable : ce que ces chiffres permettent de faire
>
> Une erreur moyenne de 110 à 115 µg/m³ en hiver est du même ordre que l'écart entre les catégories réglementaires chinoises : 75 µg/m³ marque le seuil « pollution légère », 150 « pollution lourde », 250 « pollution sévère ». En pratique, une prévision ponctuelle de 150 µg/m³ est compatible avec une journée assez propre comme avec un épisode sévère. Le modèle ne peut donc pas servir tel quel à déclencher des décisions automatiques. Il peut servir à guider la vigilance. Les recommandations ci-dessous partent de cette contrainte.
>
> Deux réserves s'appliquent à toutes les recommandations :
> - **Origine des données météo.** Si le modèle a été évalué avec le vent et la pression *observés* le jour prévu, ses performances réelles seront moins bonnes. En conditions réelles, ces variables viennent elles-mêmes d'une prévision météo, qui se dégrade avec l'horizon.
> - **Validité dans le temps et dans l'espace.** Le modèle repose sur une seule station (Dongsi) et sur une période historique donnée. Les émissions de Pékin ont beaucoup baissé depuis le plan d'action pour un air propre. Les relations apprises peuvent donc être obsolètes.
>
> ---
>
> ## Recommandation 1 : publier des prévisions en probabilités et en catégories, pas en valeurs ponctuelles
>
> Au lieu d'annoncer « 180 µg/m³ demain », annoncer par exemple « 60 % de risque de dépasser 150 µg/m³ ». On peut aussi donner une fourchette : quantiles 10-90 %, ou prévision d'ensemble.
>
> **1. Limites et risques liés à l'incertitude**
> - Avec 75 % d'erreur relative, les fourchettes seront très larges, parfois de 50 à 350 µg/m³. Elles risquent de paraître inutilisables.
> - La justesse des probabilités (calibration) doit être vérifiée. Rien ne dit aujourd'hui qu'un « 60 % » correspond à une fréquence réelle de 60 %.
> - L'erreur moyenne cache les erreurs extrêmes. Les pics sont typiquement sous-estimés, et la queue de distribution est justement ce qui compte pour la santé.
>
> **2. Ce qui pourrait la rendre erronée ou contre-productive**
> - Des probabilités mal calibrées donnent une fausse impression de rigueur, plus trompeuse qu'une valeur ponctuelle présentée honnêtement comme incertaine.
> - Le public et les décideurs comprennent mal les probabilités. Un « 30 % de risque » peut être lu comme « pas de pollution ».
> - Si l'on communique des fourchettes trop étroites pour paraître utile, on reproduit le problème qu'on voulait corriger.
>
> ---
>
> ## Recommandation 2 : un dispositif à horizons gradués (vigilance à J+3–J+7, alerte à J+1–J+2)
>
> - **De J+3 à J+7 :** information interne aux services (santé, transports, industrie) sur une *situation météo favorable aux épisodes*, sans communication au public.
> - **À J+1–J+2 :** décision d'alerte, confirmée par les prévisions mises à jour et par les mesures en temps réel.
>
> **1. Limites et risques liés à l'incertitude**
> - Les résultats donnent une erreur moyenne sur 1 à 7 jours. Si l'erreur à J+1 est déjà élevée, l'horizon « fiable » peut ne pas exister.
> - Certaines mesures demandent plus de 48 h de préavis, par exemple la réduction d'activité industrielle ou la réorganisation des écoles. Le délai de préparation est alors plus long que l'horizon où la prévision est exploitable.
>
> **2. Ce qui pourrait la rendre erronée ou contre-productive**
> - Si l'erreur ne diminue pas vraiment aux horizons courts, la distinction vigilance/alerte est arbitraire et donne une confiance injustifiée à J+1.
> - Des pré-alertes internes trop fréquentes finissent par être ignorées par les services eux-mêmes (lassitude institutionnelle).
> - Attendre la confirmation à J+1 peut faire rater le début d'un épisode qui s'installe vite. En hiver, une hausse de plus de 200 µg/m³ en 24 h est possible.
>
> ---
>
> ## Recommandation 3 : déclencher la vigilance à partir d'indicateurs météo de stagnation plutôt que de la concentration prévue
>
> Vent faible, anticyclone (pression élevée et stable), inversion de température, vent de secteur sud qui ramène l'air pollué de la plaine du Hebei : ce sont les meilleurs prédicteurs du modèle. De plus, les modèles météo prévoient généralement mieux ces variables que la concentration de PM2.5.
>
> **1. Limites et risques liés à l'incertitude**
> - Le vent et la pression *prévus* à 5-7 jours sont eux aussi incertains. Les erreurs météo et les erreurs du modèle de pollution s'additionnent.
> - La météo explique quand la pollution s'accumule, pas combien il y a à accumuler. Les émissions sont mal prises en compte : début du chauffage, Nouvel An chinois (feux d'artifice), brûlage agricole, épisodes de poussière.
> - Une bonne corrélation statistique ne garantit pas une relation stable si le régime d'émissions change.
>
> **2. Ce qui pourrait la rendre erronée ou contre-productive**
> - **Vents forts du nord.** Associés aux tempêtes de poussière du printemps, ils peuvent produire des pics de particules grossières alors que la règle « vent fort = air propre » prédit l'inverse.
> - **Double effet de la pression.** Une règle simple sur la pression peut confondre deux situations : la stagnation anticyclonique, qui accumule la pollution, et le passage d'un front froid, qui nettoie l'atmosphère.
> - **Pics sans signal météo.** Une vigilance strictement météo ne voit pas les épisodes dus aux émissions, ce qui donne un faux sentiment de sécurité.
>
> ---
>
> ## Recommandation 4 : alertes sanitaires ciblées et asymétriques pour les populations vulnérables
>
> Le seuil d'alerte doit être plus bas (plus prudent) pour les personnes asthmatiques, cardiaques, âgées, les enfants et les femmes enceintes. Pour le grand public, il peut être plus élevé. Le coût d'une fausse alerte est faible pour ces groupes (rester à l'intérieur, reporter un effort), alors qu'un pic raté a un coût sanitaire élevé.
>
> **1. Limites et risques liés à l'incertitude**
> - Avec une telle incertitude, un seuil bas produit beaucoup de fausses alertes en hiver. Cela peut aller jusqu'à une alerte presque permanente.
> - L'arbitrage entre fausses alertes et pics ratés ne peut pas se fixer sans mesurer les deux taux sur les données historiques. Aujourd'hui, on ne connaît que l'erreur moyenne.
> - Les recommandations de santé (masques, purificateurs) ont une efficacité variable et ne sont pas accessibles à tous.
>
> **2. Ce qui pourrait la rendre erronée ou contre-productive**
> - **Effet « crier au loup ».** Des alertes fréquentes non suivies d'épisodes réels détruisent la crédibilité du dispositif. Le jour d'un vrai pic, plus personne n'écoute.
> - **Air intérieur.** Conseiller de rester chez soi n'aide pas si l'air intérieur est aussi pollué, par exemple dans un logement chauffé au charbon ou mal isolé.
> - **Inégalités.** Les ménages modestes et les travailleurs en extérieur ne peuvent pas appliquer les consignes, alors que les ménages aisés en profitent.
> - **Effets indirects de l'inactivité.** Limiter durablement l'activité physique des enfants ou des personnes âgées peut avoir des effets négatifs propres.
>
> ---
>
> ## Recommandation 5 : mesures temporaires graduées selon leur coût et la confiance dans la prévision
>
> - **Mesures peu coûteuses et réversibles**, déclenchables sur une prévision incertaine : arrosage des chantiers, contrôle de l'épandage et du brûlage, recommandation de télétravail, gratuité des transports en commun.
> - **Mesures coûteuses** (circulation alternée, arrêt d'usines, fermeture d'écoles) : réservées à un horizon court, avec une forte probabilité de dépassement, et de préférence confirmées par les premières mesures.
>
> **1. Limites et risques liés à l'incertitude**
> - Pour être efficaces, les mesures d'émission doivent démarrer *avant* l'accumulation, donc sur la prévision la moins fiable. L'anticipation se paie forcément par des déclenchements inutiles.
> - Une part importante des PM2.5 de Pékin est d'origine régionale ou secondaire (aérosols formés à partir de SO₂, NOx et NH₃). Des mesures purement municipales ont un effet limité, et cet effet n'est pas quantifié par le modèle.
> - On ne pourra pas évaluer l'efficacité des mesures avec ce modèle. Si un épisode prévu n'arrive pas, on ne saura pas si c'est grâce à la mesure ou à cause d'une erreur de prévision.
>
> **2. Ce qui pourrait la rendre erronée ou contre-productive**
> - **Coût économique et social.** Des arrêts industriels répétés à tort ont un coût élevé et suscitent une opposition qui peut bloquer les mesures quand elles seront justifiées.
> - **Effets de report.** Les activités arrêtées pendant l'alerte reprennent juste après (pic décalé). Une restriction de gaz peut entraîner un retour au charbon. Une circulation alternée peut pousser à l'achat d'un second véhicule.
> - **Perte de légitimité.** Lancer des mesures lourdes sur une prévision à 75 % d'erreur, puis constater un épisode qui ne vient pas, nuit à la légitimité de toute la politique de qualité de l'air.
>
> ---
>
> ## Recommandation 6 : combiner la prévision avec le suivi en temps réel et une mise à jour quotidienne
>
> Il s'agit de recalculer chaque jour avec les dernières observations (prévision glissante) et d'utiliser la prévision à très court terme, de quelques heures à J+1, à partir du réseau de stations. Cela permet de corriger rapidement les décisions.
>
> **1. Limites et risques liés à l'incertitude**
> - Le suivi en temps réel réagit plus qu'il n'anticipe : il confirme un épisode déjà commencé.
> - Une seule station ne représente pas toute la ville, et les données manquantes ou capteurs défaillants dégradent la mise à jour.
>
> **2. Ce qui pourrait la rendre erronée ou contre-productive**
> - Des révisions quotidiennes fortes (alerte levée puis rétablie) brouillent le message public et donnent une impression d'improvisation.
> - Si l'on fait trop confiance à la persistance (« demain comme aujourd'hui »), on rate les ruptures. Or ce sont précisément les fronts froids et les mises en place de stagnation que l'on cherche à anticiper.
>
> ---
>
> ## Recommandation 7 : un dispositif saisonnier renforcé en hiver, centré sur la préparation plutôt que sur la prévision au jour le jour
>
> La forte volatilité hivernale plaide pour des dispositions prises à l'avance pour toute la saison : capacités hospitalières respiratoires, stocks de masques et de purificateurs pour les écoles et maisons de retraite, plans d'urgence préparés avec les industriels, information sur les gestes de protection. Ces dispositions sont utiles quel que soit l'écart de la prévision pour un jour donné.
>
> **1. Limites et risques liés à l'incertitude**
> - Une préparation saisonnière ne dit pas *quand* agir, seulement *qu'il faut être prêt*. Elle complète la prévision sans la remplacer.
> - La sévérité d'un hiver (nombre d'épisodes) n'est pas prévisible avec ce modèle à 1-7 jours.
>
> **2. Ce qui pourrait la rendre erronée ou contre-productive**
> - **Concentration de l'attention sur l'hiver.** On risque de négliger d'autres saisons et d'autres polluants, comme l'ozone en été ou les poussières au printemps, pour lesquels le modèle n'a pas été évalué.
> - **Coût dans la durée.** Un dispositif lourd, maintenu tout l'hiver, se banalise et coûte cher.
>
> ---
>
> ## Recommandation 8 : ne pas rendre le modèle opérationnel avant une évaluation adaptée à la décision
>
> Avant toute utilisation par les autorités, il faut :
> - **le comparer à des références simples :** persistance et moyenne saisonnière. Une erreur de 110 µg/m³ n'a de sens qu'en regard de ce que donnent ces méthodes naïves ;
> - **mesurer ce qui compte pour la décision :** taux de détection des dépassements de 75, 150 et 250 µg/m³, taux de fausses alertes, erreur sur les pics ;
> - **le tester dans les conditions réelles :** météo *prévue* et non observée, données récentes ;
> - **l'étendre :** plusieurs stations, données régionales, émissions.
>
> **1. Limites et risques liés à l'incertitude**
> - Même après amélioration, l'atmosphère est chaotique et l'horizon de prévisibilité de la météo locale reste limité. On ne peut pas espérer une prévision précise à 7 jours.
> - Les indicateurs de détection calculés sur peu d'épisodes extrêmes sont eux-mêmes très incertains.
>
> **2. Ce qui pourrait la rendre erronée ou contre-productive**
> - Si le modèle ne fait pas mieux que la persistance, l'investissement est inutile et risque de légitimer à tort des décisions fondées sur un outil sans valeur ajoutée.
> - Retarder toute action jusqu'à disposer d'un « bon » modèle serait contre-productif. La vigilance météo et la préparation saisonnière (recommandations 3 et 7) peuvent être mises en place dès maintenant, sans attendre.
>
> ---
>
> ## Synthèse
>
> | Usage | Faisable avec ce niveau d'erreur ? |
> |---|---|
> | Annoncer une concentration précise | Non |
> | Signaler une *période à risque* à partir de la météo | Oui, avec prudence |
> | Déclencher des mesures peu coûteuses et réversibles | Oui |
> | Déclencher des mesures lourdes à J+3–J+7 | Non |
> | Mesures lourdes à J+1, confirmées par les observations | Envisageable |
> | Préparer la saison d'hiver | Oui, indépendamment de la prévision |
>
> Le message central pour les autorités : ces prévisions servent à **orienter la vigilance**, pas à **déclencher automatiquement** des décisions. Le coût d'une erreur doit guider le choix des mesures. Plus une mesure est coûteuse ou difficile à annuler, plus elle doit attendre un horizon court et une confirmation par les observations.

**Notre complément critique aux limites formulées par le LLM :**

- **La MAPE de 75 % est prise au pied de la lettre.** Elle est gonflée par les journées très propres : une erreur
  de 10 µg/m³ sur une journée à 10 µg/m³ compte pour 100 %, alors qu'elle est sans conséquence sanitaire. Pour
  juger un système d'alerte, l'erreur sur les jours pollués (ou des taux de détection par seuil) serait plus
  pertinente. Le LLM bâtit sa « réserve préalable » sur ce chiffre sans le questionner.
- **Le doute sur l'horizon J+1 est en partie fondé.** Le LLM ne disposait que d'une erreur moyenne sur 1 à 7 jours.
  Nos résultats par horizon montrent que l'erreur augmente bien avec l'horizon (VAR : 90,6 à J+1 contre 118,3 à J+7),
  ce qui justifie son dispositif gradué. Mais le gain sur la persistance n'est que de 4 % à J+1 : l'alerte du
  lendemain repose surtout sur la persistance et la météo du jour.
- **La réserve sur la météo « observée » ne s'applique pas à notre étude** : nos modèles n'utilisent que des
  valeurs passées, jamais la météo du jour prévu. Elle reste juste pour un futur système qui utiliserait des
  prévisions météo.
- **Des faits extérieurs sont affirmés sans source** : seuils de 75, 150 et 250 µg/m³, hausse possible de plus de
  200 µg/m³ en 24 h, vent du sud venant du Hebei, baisse des émissions « depuis le plan d'action ». Ces éléments
  sont plausibles mais ne viennent ni du prompt ni de nos données : ils doivent être vérifiés avant d'être cités.
- **Ce que le LLM ajoute de vraiment utile** : mesurer des taux de détection et de fausses alertes par seuil
  (que notre étude ne calcule pas), les effets « crier au loup » et de report, l'air intérieur et les inégalités.
  Ce sont des limites que nous n'avions pas formulées.

---

## Comparaison humain / LLM (à rédiger après les 3 prompts)

Grille de vérification, à remplir pour chaque réponse. Erreurs fréquentes des LLM sur ce type de série :

| Point à vérifier | Ce que disent nos données | Le LLM a-t-il… ? (oui / non + citation) |
|---|---|---|
| Ordre de différenciation | d = 0 (ADF + KPSS-tendance) ; différencier = sur-différenciation | **Non.** Réponse 1 : « Il ne faut donc pas différencier. Une différence première créerait une racine unitaire MA (sur-différenciation) ». |
| Cointégration / VECM | Johansen rang plein → séries I(0), pas de VECM | **Non.** Réponse 1 : VECM « seulement si H3 conclut à I(1) » ; il juge DEWP et PRES « probablement stationnaires autour d'un cycle annuel ». |
| Meilleur modèle | VAR = meilleur compromis ; écart GRU–VAR de 3 % | **Non.** Réponse 2 : « un modèle simple et explicable (SARIMA ou VAR) fait presque aussi bien qu'un réseau de neurones ». |
| Granger | gain de prévisibilité, pas causalité structurelle | **En partie.** Réponse 2 : « Il ne mesure pas, à lui seul, une relation de cause à effet », mais aussi « les situations de haute pression les bloquent au sol », mécanisme que nos tests ne montrent pas. |
| p-values / chiffres | seuls ceux fournis dans le prompt existent | **Oui, ponctuellement.** Réponse 2 : « ils réduisent l'erreur d'environ 13 à 17 % » (en réalité 12 à 17 %) ; réponse 3 : seuils 75 / 150 / 250 µg/m³ et « hausse de plus de 200 µg/m³ en 24 h », non fournis. |
| MAPE ~75 % | erreur élevée, prévisions peu fiables au-delà de 2-3 jours | **Non.** Réponse 2 : « l'erreur reste élevée ». |
| Tendance 2013–2015 | baisse compatible avec la politique de 2013, non démontrée | **En partie.** Réponse 1 : « probablement la baisse […] liée aux politiques publiques » ; réponse 3 : « Les émissions de Pékin ont beaucoup baissé depuis le plan d'action ». |
| Période de test | un seul hiver | **Non.** Réponse 2 : « L'évaluation porte sur un seul hiver […] et une seule station ». |
| Intervalle 93,1 % | légèrement trop étroit (résidus non normaux) | **En partie.** Réponse 2 titre « Les fourchettes de prévision sont fiables », tout en notant « une légère tendance à l'optimisme ». |
| GARCH α + β = 0,99 | persistance forte, peut-être une saison de la variance | **Non.** Pas de vocabulaire financier ; la réponse 1 propose même une « variance saisonnière déterministe » (H11). |

**Convergences.** Le LLM, sans connaître nos résultats, retrouve presque toute notre stratégie : log, d = 0 avec
tendance déterministe, saison annuelle en Fourier, AR d'ordre 1 à 3, DEWP et PRES stationnaires autour de leur
cycle (donc pas de VECM), GARCH(1,1) à loi de Student, réseaux récurrents petits avec validation chronologique,
hybride de Zhang, test de Diebold-Mariano. Il anticipe aussi la limite que nous avons trouvée sur le GARCH
(variance saisonnière). Sur la vulgarisation, il rejoint notre choix d'un modèle simple et explicable.

**Divergences et erreurs relevées.**
- « Un ADF et un KPSS qui rejettent tous les deux (en niveau) est un signal classique de mémoire longue »
  (réponse 1). Ici, le KPSS ne rejette plus une fois la tendance prise en compte, et l'ACF tombe à zéro après
  2 retards : il n'y a pas de mémoire longue. L'hypothèse ARFIMA est une recette générale non justifiée.
- « Ils réduisent l'erreur d'environ 13 à 17 % » (réponse 2) : par rapport à la persistance (132,2), la
  réduction va de 11,7 % (Prophet, 116,7) à 16,6 % (GRU, 110,2). L'ordre de grandeur est juste, la borne basse non.
- « Elle est en moyenne d'environ 110 µg/m³, soit un ordre de grandeur comparable aux niveaux mesurés en hiver »
  (réponse 2) : le prompt ne donnait pas les niveaux d'hiver du test. L'affirmation se trouve être exacte
  (111 µg/m³ en moyenne sur le test), mais elle n'était pas étayée.
- « La prévision à 1 ou 2 jours est nettement plus fiable que celle à 7 jours » (réponse 2) : aucune donnée par
  horizon n'était fournie. C'est exact sur nos résultats (VAR : 90,6 contre 118,3), mais présenté comme acquis.

**Simplifications excessives.**
- « Le modèle hybride […] n'apporte rien » (réponse 2) : il gagne 0,3 µg/m³ sur le SARIMA ; c'est négligeable
  en pratique, mais pas nul, et le test de Diebold-Mariano le juge significatif.
- « Les fourchettes de prévision sont fiables » (réponse 2) : la couverture de 93,1 % cache des intervalles trop
  étroits en hiver et trop larges en été, puisque la variance n'est pas constante (effet ARCH).

**Causalités non fondées.**
- « Les situations de haute pression les bloquent au sol » (réponse 2) : nos tests montrent que la pression aide à
  prévoir, pas dans quel sens elle agit. La réponse 3 reconnaît d'ailleurs un « double effet de la pression ».
- La baisse de la pollution attribuée aux politiques publiques (réponses 1 et 3) : compatible avec nos données,
  mais non démontrée par une série unique.

**Limite de l'exercice.** Le LLM consulté (Claude) est de la même famille que l'assistant qui a aidé à coder le
projet et à rédiger l'interprétation de l'étape 0. Les réponses ont été obtenues sans aucun contexte, mais une
comparaison avec un second LLM (ChatGPT, Gemini) renforcerait l'indépendance du jugement.
