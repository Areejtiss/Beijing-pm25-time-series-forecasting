const fs = require('fs');
const path = require('path');
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, Table, TableRow, TableCell,
  WidthType, ShadingType, BorderStyle, ImageRun, PageBreak, Footer, Header, PageNumber, LevelFormat,
  TableOfContents,
} = require('docx');

const PROJ = process.argv[2];
const OUT = process.argv[3];
const FIG = path.join(PROJ, 'figures');
const CONTENT_W = 9638; // A4 (11906) - 2 x 1134 DXA de marge

// ---------- helpers ----------
function runs(text, base = {}) {
  // **gras** et _italique_ minimalistes
  const out = [];
  // l'italique exige un _ hors d'un mot : les noms de fichiers (notebook_python.ipynb) restent intacts
  const re = /(\*\*[^*]+\*\*|(?<![\w/.])_[^_]+_(?![\w]))/g;
  let last = 0, m;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(new TextRun({ text: text.slice(last, m.index), ...base }));
    const t = m[0];
    if (t.startsWith('**')) out.push(new TextRun({ text: t.slice(2, -2), bold: true, ...base }));
    else out.push(new TextRun({ text: t.slice(1, -1), italics: true, ...base }));
    last = m.index + t.length;
  }
  if (last < text.length) out.push(new TextRun({ text: text.slice(last), ...base }));
  return out;
}
const P = (t, opts = {}) => new Paragraph({ children: runs(t), spacing: { after: 120 }, alignment: AlignmentType.JUSTIFIED, ...opts });
const H1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)] });
const H2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] });
const H3 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun(t)] });
const B = (t, level = 0) => new Paragraph({ numbering: { reference: 'puces', level }, children: runs(t), spacing: { after: 60 }, alignment: AlignmentType.JUSTIFIED });
const TODO = (t) => new Paragraph({
  spacing: { after: 120 },
  children: [new TextRun({ text: '[À COMPLÉTER] ', bold: true, highlight: 'yellow' }), new TextRun({ text: t, highlight: 'yellow' })],
});
const PB = () => new Paragraph({ children: [new PageBreak()] });

function pngSize(file) {
  const b = fs.readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), data: b };
}
let nFig = 0;
function figure(nom, legende, largeurPx = 620) {
  const { w, h, data } = pngSize(path.join(FIG, nom));
  nFig += 1;
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 60 },
      children: [new ImageRun({ type: 'png', data, transformation: { width: largeurPx, height: Math.round(largeurPx * h / w) },
        altText: { title: legende, description: legende, name: nom } })],
    }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 },
      children: [new TextRun({ text: `Figure ${nFig} — ${legende}`, italics: true, size: 18 })] }),
  ];
}
let nTab = 0;
function table(lignes, poids, legende, gauche = false) {
  const total = poids.reduce((a, b) => a + b, 0);
  const widths = poids.map((p) => Math.floor(CONTENT_W * p / total));
  widths[widths.length - 1] += CONTENT_W - widths.reduce((a, b) => a + b, 0);
  const border = { style: BorderStyle.SINGLE, size: 4, color: 'BFBFBF' };
  const borders = { top: border, bottom: border, left: border, right: border };
  const rows = lignes.map((l, i) => new TableRow({
    tableHeader: i === 0,
    children: l.map((c, j) => new TableCell({
      width: { size: widths[j], type: WidthType.DXA }, borders,
      shading: i === 0 ? { type: ShadingType.CLEAR, fill: '1F3864', color: 'auto' } : (i % 2 === 0 ? { type: ShadingType.CLEAR, fill: 'F2F5FA', color: 'auto' } : undefined),
      margins: { top: 40, bottom: 40, left: 80, right: 80 },
      children: [new Paragraph({ alignment: (j === 0 || gauche) ? AlignmentType.LEFT : AlignmentType.CENTER,
        children: runs(String(c), { size: 18, ...(i === 0 ? { bold: true, color: 'FFFFFF' } : {}) }) })],
    })),
  }));
  nTab += 1;
  return [
    new Paragraph({ keepNext: true, spacing: { before: 120, after: 60 },
      children: [new TextRun({ text: `Tableau ${nTab} — ${legende}`, italics: true, size: 18 })] }),
    new Table({ width: { size: CONTENT_W, type: WidthType.DXA }, columnWidths: widths, rows }),
    new Paragraph({ spacing: { after: 120 }, children: [] }),
  ];
}

// ---------- contenu ----------
const c = [];

// Page de titre
c.push(
  new Paragraph({ spacing: { before: 1800, after: 120 }, alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'TEK-UP — Cours Séries Temporelles pour Data Science & IA', size: 22, color: '595959' })] }),
  new Paragraph({ spacing: { before: 600, after: 200 }, alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Prévoir la pollution aux particules fines à Pékin', bold: true, size: 44, color: '1F3864' })] }),
  new Paragraph({ spacing: { after: 600 }, alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'PM2.5 journalière à la station Dongsi (2013-2017) : de l’ARIMA aux réseaux récurrents, avec VAR, cointégration, GARCH et IA générative', size: 26, color: '2E5597' })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, children: [new TextRun({ text: 'Mini-projet — Option B : données environnementales', size: 22 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 800, after: 80 }, children: [new TextRun({ text: 'Réalisé par', size: 20, color: '595959' })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 240 }, children: [new TextRun({ text: 'Arij TISS  •  Achraf GHARBI  •  Iyed OUERGHI', bold: true, size: 26, color: '1F3864' })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, children: [new TextRun({ text: 'Enseignant : A. Dhouibi — Année 2026', size: 22 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 1200 }, children: [new TextRun({ text: 'Langage principal : R  •  Réplication : Python  •  Données : UCI Machine Learning Repository (n° 501)', size: 18, color: '808080' })] }),
  PB(),
);

// Résumé (synthèse pour le lecteur pressé)
c.push(H1('Résumé'));
c.push(P('**Objectif.** Ce projet évalue la possibilité de prévoir, de 1 à 7 jours à l’avance, la concentration journalière de particules fines PM2.5 à la station urbaine de Dongsi (Pékin), afin d’anticiper les épisodes de pollution. Il compare des modèles économétriques (SARIMA, VAR, GARCH), des réseaux de neurones récurrents (LSTM, GRU), une approche hybride et Prophet.'));
c.push(P('**Données et méthode.** 1 461 jours de mesures (mars 2013 à février 2017), agrégés à partir de données horaires. Les modèles sont estimés sur les 1 314 premiers jours et évalués sur les 147 derniers (hiver 2016-2017), au moyen de 141 prévisions glissantes à 7 jours, de quatre métriques d’erreur et du test de Diebold-Mariano. L’étude est réalisée en R et répliquée en Python.'));
c.push(...table([
  ['Modèle', 'RMSE (1 à 7 jours)', 'RMSE à 1 jour', 'MAPE (%)'],
  ['GRU', '110,2', '91,4', '81,5'],
  ['LSTM', '111,2', '98,1', '80,7'],
  ['**VAR(2)**', '**113,6**', '**90,6**', '**73,5**'],
  ['Hybride SARIMA + LSTM', '115,3', '97,6', '74,1'],
  ['SARIMA', '115,6', '98,2', '73,7'],
  ['Prophet', '116,7', '116,7', '76,1'],
  ['Prévision naïve (référence)', '132,2', '94,3', '170,8'],
], [3.2, 2, 2, 1.6], 'Synthèse des performances sur l’échantillon test (erreurs en µg/m³)'));
c.push(P('**Principaux enseignements.**'));
c.push(B('La série est stationnaire autour d’une tendance décroissante (environ −25 % entre 2013 et fin 2015) : aucune différenciation n’est nécessaire (d = 0). Sa mémoire est courte, de type AR(2).'));
c.push(B('Le vent et la pression précèdent la pollution au sens de Granger (p < 0,001). Les séries météorologiques sont stationnaires (rang de Johansen plein) : un VECM n’est pas justifié.'));
c.push(B('La variabilité de la pollution est forte et persistante en hiver (GARCH(1,1)-Student, α + β = 0,99).'));
c.push(B('Tous les modèles battent nettement la prévision naïve, mais restent proches les uns des autres (RMSE de 110 à 117 µg/m³). Les réseaux récurrents gagnent environ 3 % de RMSE, au prix de l’interprétabilité.'));
c.push(P('**Recommandation.** Le **VAR(2)** est le meilleur compromis pour un usage d’alerte : il est le plus précis à un jour, interprétable, fournit des intervalles de prévision et ne coûte presque rien à estimer. Au-delà de 2 à 3 jours, aucun modèle n’est fiable sans prévisions météorologiques en entrée : c’est la principale piste d’amélioration.'));

c.push(
  PB(),
  new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun('Sommaire')] }),
  new TableOfContents('Sommaire', { hyperlink: true, headingStyleRange: '1-2' }),
);

// 1. Introduction (saut de page porté par le titre : pas de page blanche si le sommaire remplit sa page)
c.push(new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: true, children: [new TextRun('1. Introduction')] }));
c.push(P('**Choix de la thématique.** Nous avons retenu l’option environnementale parce que la pollution aux particules fines de Pékin combine les difficultés que ce cours vise à traiter : une forte saisonnalité (chauffage au charbon en hiver), une tendance de long terme liée aux politiques publiques, des épisodes extrêmes et une dépendance physique à la météo, qui justifie une modélisation multivariée.'));
c.push(P('**Série retenue.** La variable cible est la concentration journalière moyenne en PM2.5 (µg/m³) à la station urbaine centrale de Dongsi, de mars 2013 à février 2017. Elle est accompagnée de trois variables météorologiques : point de rosée (DEWP), pression atmosphérique (PRES) et vitesse du vent (WSPM).'));
c.push(P('**Question de modélisation.** Peut-on prévoir la concentration en PM2.5 de 1 à 7 jours à l’avance, et quel type de modèle (économétrique, multivarié, neuronal, hybride) offre le meilleur compromis entre précision, interprétabilité et coût, pour un usage d’anticipation des pics de pollution ?'));
c.push(P('**Démarche.** Chaque choix est justifié par un diagnostic : transformation (asymétrie), ordre de différenciation (ADF et KPSS croisés), ordres ARMA (ACF/PACF puis recherche automatique), ordre du VAR (critères d’information), modélisation de la variance (test ARCH-LM). Tous les modèles sont évalués sur le même échantillon test, avec les mêmes métriques et un test de Diebold-Mariano. **R est le langage principal** : toute l’étude est réalisée dans notebook_R.Rmd, et les chiffres et figures de ce rapport en proviennent. Elle est répliquée en Python (notebook_python.ipynb), ce qui permet de vérifier les estimations du socle économétrique par un second logiciel ; les résultats concordent.'));

// 2. Données
c.push(H1('2. Données et préparation'));
c.push(H2('2.1 Source'));
c.push(P('Les données proviennent du jeu « Beijing Multi-Site Air Quality » du UCI Machine Learning Repository (jeu n° 501 ; Zhang et al., 2017). Il fournit des mesures horaires pour 12 stations, du 1er mars 2013 au 28 février 2017. Les concentrations de polluants proviennent du Beijing Municipal Environmental Monitoring Center. Les variables météorologiques ont été appariées par le fournisseur avec la station de la China Meteorological Administration la plus proche : c’est la seule transformation appliquée en amont. Les données ne sont ni homogénéisées ni corrigées, et les valeurs manquantes sont laissées vides.'));
c.push(P('L’archive est téléchargée dans le code (avec trois tentatives et une copie en cache locale), ce qui rend le notebook exécutable sur une machine vierge. Seule la station Dongsi est chargée.'));
c.push(H2('2.2 Valeurs manquantes et agrégation journalière'));
c.push(P('Sur 35 064 heures, les manquants sont limités pour la cible et la météo, mais plus nombreux pour CO :'));
c.push(...table([
  ['Variable', 'Heures manquantes', '%', 'Jours rejetés (< 18 h)', '%'],
  ['PM2.5', '750', '2,14', '33', '2,26'],
  ['NO2', '1 601', '4,57', '67', '4,59'],
  ['CO', '3 197', '9,12', '137', '9,38'],
  ['SO2', '663', '1,89', '31', '2,12'],
  ['WSPM / DEWP / PRES', '14 / 20 / 20', '< 0,1', '0', '0'],
], [3, 2, 1, 2.5, 1], 'Valeurs manquantes au pas horaire et jours rejetés par la règle de qualité'));
c.push(P('Les données horaires sont agrégées en **moyennes journalières** (somme pour la pluie). Une moyenne calculée sur moins de 18 heures valides sur 24 est jugée non représentative et remplacée par une valeur manquante. Les jours rejetés (2,3 % pour PM2.5) sont isolés : ils sont reconstitués par **interpolation linéaire temporelle**. Cela sous-estime légèrement la variabilité de ces jours (voir limites). La série obtenue compte 1 461 jours, avec une fréquence journalière déclarée explicitement (objet ts sous R ; DatetimeIndex, freq = ’D’ dans la réplication Python).'));
c.push(H2('2.3 Découpage'));
c.push(P('Le découpage est **chronologique** (90 % / 10 %) : apprentissage sur 1 314 jours (1er mars 2013 → 4 octobre 2016), test sur 147 jours (5 octobre 2016 → 28 février 2017). Point important pour l’interprétation : le test couvre **uniquement la saison de chauffage**. Sa moyenne (111 µg/m³) est nettement supérieure à celle du train (83 µg/m³).'));

// 3. Exploration
c.push(H1('3. Analyse exploratoire'));
c.push(H2('3.1 Visualisation'));
c.push(...figure('01_pm25_serie.png', 'PM2.5 journalière à Dongsi (échantillon d’apprentissage)'));
c.push(P('La série alterne des épisodes de forte pollution de quelques jours (jusqu’à 567 µg/m³) et des chutes brutales, typiques du passage d’un vent du nord qui « nettoie » l’atmosphère. Les pics sont concentrés en hiver. La distribution est très asymétrique : moyenne 83,2, médiane 65,6, écart-type 69,0, skewness 1,82, kurtosis en excès 5,1.'));
c.push(...figure('02_variables.png', 'PM2.5 et variables météorologiques : dynamiques et échelles différentes'));
c.push(P('Les variables météo ont des échelles et des dynamiques très différentes. DEWP et PRES suivent un cycle annuel très régulier et de grande amplitude, alors que WSPM et PM2.5 sont dominées par des fluctuations de court terme. Cette différence motive la normalisation des entrées des réseaux de neurones.'));
c.push(...figure('03_saison_correlations.png', 'PM2.5 par mois et corrélations entre variables météorologiques'));
c.push(P('Le boxplot mensuel montre que la **médiane** varie peu au cours de l’année (environ 55 à 80 µg/m³). En revanche, la **dispersion** et les valeurs extrêmes explosent d’octobre à mars. La saisonnalité porte donc davantage sur la variance que sur le niveau, ce que confirmeront le SARIMA (termes de Fourier peu significatifs) et le GARCH. DEWP et PRES sont fortement corrélées (−0,79) : leur inclusion simultanée dans le VAR est à garder en tête pour l’interprétation.'));

c.push(H2('3.2 ACF et PACF'));
c.push(...figure('04_acf_pacf.png', 'ACF et PACF de PM2.5, brute (haut) et différenciée (bas)'));
c.push(P('**Série brute.** L’ACF est significative aux retards 1 (≈ 0,55) et 2 (≈ 0,18), puis quasi nulle. La PACF présente un pic à 1, un pic négatif à 2 (≈ −0,18), puis plus rien. C’est la signature d’un **AR(2)** : un épisode de pollution persiste 2 à 3 jours. L’ACF ne décroît pas lentement : aucun signe de racine unitaire.'));
c.push(P('**Série différenciée.** Un pic négatif marqué au retard 2 de l’ACF (≈ −0,25) et une PACF négative qui s’éteint lentement sur plus de 10 retards : c’est la signature classique d’une **sur-différenciation**. Différencier introduit une structure MA artificielle. La conclusion graphique est **d = 0**.'));

c.push(H2('3.3 Décomposition STL'));
c.push(P('La transformation logarithmique ramène l’asymétrie de 1,82 à −0,45 (kurtosis en excès −0,06). Une décomposition additive de log(PM2.5) équivaut à une décomposition multiplicative en niveau. Elle est réalisée par STL avec une période de 365 jours.'));
c.push(...figure('05_stl.png', 'Décomposition STL de log(PM2.5), période 365 jours', 560));
c.push(B('**Tendance** : baisse de 4,26 à 3,97 en log, soit environ −25 % en niveau entre 2013 et novembre 2015, puis légère remontée en 2016. Cette évolution est _compatible_ avec le plan national d’action contre la pollution de l’air de 2013, mais la série seule ne permet pas d’établir ce lien causal.'));
c.push(B('**Saison** : avec seulement ~3,6 cycles annuels, chaque jour de l’année n’a que 3 ou 4 observations. La composante saisonnière n’est donc pas une courbe lisse : elle absorbe une partie du bruit journalier. On y lit cependant une amplitude bien plus forte en hiver. **Conséquence** : dans les modèles, la saison annuelle est représentée par deux paires de termes de Fourier (courbe lisse, 4 paramètres) plutôt que par cette composante.'));
c.push(B('**Résidus** : centrés, plus dispersés en hiver (hétéroscédasticité visible, testée en section 4.3).'));

c.push(H2('3.4 Valeurs aberrantes'));
c.push(P('Une première approche (IQR des résidus d’une STL robuste) a été **abandonnée après diagnostic**. Avec 3,6 cycles, la saison robuste colle presque exactement aux données : l’IQR des résidus tombait à 6×10⁻⁵ et 45 % des jours étaient déclarés « aberrants », ce qui est absurde. Nous utilisons donc un **boxplot glissant** : chaque jour de log(PM2.5) est comparé à la distribution des 31 jours qui l’entourent, ce qui neutralise la saisonnalité.'));
c.push(...figure('06_aberrants.png', 'Valeurs aberrantes détectées par boxplot glissant (31 jours, 1,5 × IQR, échelle log)'));
c.push(P('Aucun jour ne dépasse 3 × IQR. À 1,5 × IQR, 11 jours (0,8 %) sont signalés, et ce sont **tous des jours anormalement propres** (3,8 à 20 µg/m³) au milieu de périodes polluées. Ce sont des journées de vent du nord, donc des phénomènes physiques réels et non des erreurs de capteur. **Traitement retenu : conservation**, avec une variable indicatrice disponible. Corriger ces valeurs effacerait l’effet de dispersion que le VAR doit justement capturer.'));

c.push(H2('3.5 Stationnarité'));
c.push(P('Les tests ADF (H0 : racine unitaire) et KPSS (H0 : stationnarité) ont des hypothèses nulles opposées ; nous les croisons. KPSS est appliqué autour d’une constante et autour d’une tendance linéaire.'));
c.push(...table([
  ['Série', 'ADF p', 'KPSS (niveau) p', 'KPSS (tendance) p', 'Conclusion'],
  ['PM2.5', '< 0,01', '0,051', '> 0,10', 'Stationnaire'],
  ['log(PM2.5)', '< 0,01', '0,010', '> 0,10', 'Stationnaire autour d’une tendance'],
  ['Δ log(PM2.5)', '< 0,01', '> 0,10', '> 0,10', 'Stationnaire (sur-différenciée)'],
  ['WSPM', '< 0,01', '> 0,10', '0,019', 'Stationnaire'],
  ['DEWP', '0,516', '0,057', '< 0,01', 'Ambigu'],
  ['PRES', '0,238', '0,047', '< 0,01', 'Racine unitaire possible'],
  ['Δ DEWP, Δ PRES', '< 0,01', '> 0,10', '> 0,10', 'Stationnaires'],
], [2.2, 1.3, 1.6, 1.7, 3], 'Tests de stationnarité (train, package tseries). Les p-values sont tronquées à [0,01 ; 0,10]'));
c.push(P('**Conclusion pour la cible : d = 0.** log(PM2.5) est stationnaire autour d’une tendance déterministe (ADF rejette la racine unitaire, KPSS ne rejette pas la stationnarité en tendance). La tendance est traitée comme une variable exogène, et non par différenciation, ce qui est cohérent avec l’ACF. Pour DEWP et PRES, le cas est ambigu : leur cycle annuel très régulier, observé sur 3,6 cycles seulement, peut être confondu avec une racine unitaire. Ce point est tranché par le test de Johansen (section 4.2). La réplication Python (statsmodels) donne les mêmes conclusions pour la cible ; les p-values diffèrent légèrement pour la météo (choix du nombre de retards de l’ADF), sans changer le diagnostic.'));

// 4. Modélisation classique
c.push(H1('4. Modélisation classique'));
c.push(H2('4.1 SARIMA'));
c.push(P('**Spécification.** La cible est y = log(PM2.5). La tendance linéaire et 2 paires de Fourier annuelles entrent en exogènes (régression avec erreurs SARIMA). La saison annuelle de période 365 ne peut pas être traitée par un terme SARIMA saisonnier (trop peu de cycles, et coût de calcul prohibitif). La saisonnalité hebdomadaire (s = 7) est testée.'));
c.push(...figure('07_acf_pacf_identification.png', 'ACF et PACF de log(PM2.5) après retrait de la tendance et de la saison annuelle'));
c.push(P('**Identification manuelle.** Après retrait de la partie déterministe, la PACF est coupée après le retard 2 (0,50 puis −0,18) et l’ACF s’éteint dès le retard 3. Aucun pic n’apparaît aux retards 7, 14 ou 21. Ordre retenu : **ARIMA(2,0,0)** sans terme saisonnier.'));
c.push(P('**Recherche automatique.** forecast::auto.arima (critère AIC, d = D = 0 imposés par les tests) retient ARIMA(2,0,0)(1,0,0)[7]. Dans la réplication Python, pmdarima retient ARIMA(2,0,0)(0,0,1)[7].'));
c.push(...table([
  ['Modèle', 'AIC', 'BIC', 'Ljung-Box p (7 / 14 / 21)', 'Jarque-Bera p', 'ARCH-LM p'],
  ['Manuel (2,0,0)', '2 984,6', '3 031,2', '0,43 / 0,45 / 0,21', '< 0,001', '0,005'],
  ['Auto (2,0,0)(1,0,0)[7]', '2 984,0', '3 035,8', '0,61 / 0,57 / 0,26', '< 0,001', '0,009'],
  ['Python : auto (2,0,0)(0,0,1)[7]', '2 983,9', '3 035,7', '0,91 / 0,80 / 0,44 *', '< 0,001', '0,009'],
], [3, 1.2, 1.2, 2.4, 1.5, 1.3], 'Comparaison des spécifications SARIMA (Ljung-Box avec correction des degrés de liberté ; * sans correction sous Python)'));
c.push(P('**Comparaison.** Les deux approches convergent sur l’essentiel : AR(2), d = 0. Le terme hebdomadaire ajouté par la recherche automatique est marginal : l’AIC gagne moins d’une unité, le BIC préfère le modèle manuel, et R et Python choisissent deux formes différentes. Nous retenons le modèle automatique pour sa meilleure blancheur des résidus, en sachant que la différence n’est pas décisive. Coefficients du modèle manuel : φ₁ = 0,60, φ₂ = −0,18 (p < 0,001) ; tendance −0,096 par an (p = 0,005), soit environ −9 % par an en niveau. Les termes de Fourier ne sont pas significatifs individuellement une fois l’AR inclus, ce qui confirme que la saison porte surtout sur la variance.'));
c.push(...figure('08_diag_auto.png', 'Diagnostic des résidus du SARIMA retenu', 560));
c.push(P('**Diagnostic complet.**'));
c.push(B('_Indépendance_ : Ljung-Box non rejeté jusqu’au retard 21. Il ne reste aucune autocorrélation linéaire à modéliser.'));
c.push(B('_Normalité_ : rejetée (asymétrie −0,76, kurtosis 3,7). La queue gauche est épaisse à cause des journées « coup de vent ». Les intervalles gaussiens sont donc approximatifs : leur couverture empirique sur le test est de 93,1 % au lieu de 95 %.'));
c.push(B('_Homoscédasticité conditionnelle_ : **rejetée** (ARCH-LM p = 0,009). La variance dépend du passé, ce qui motive la section 4.3.'));

c.push(H2('4.2 VAR, causalité de Granger et cointégration'));
c.push(P('**Spécification.** Le VAR porte sur log(PM2.5), DEWP, PRES et WSPM, en niveau, toutes stationnaires ou ambiguës (et finalement I(0), voir Johansen). Il inclut une constante, une tendance et la saison annuelle (Fourier) en exogène. L’ordre est sélectionné de 0 à 14 retards : **AIC, BIC, HQ et FPE désignent tous p = 2**, ce qui est cohérent avec l’AR(2) univarié.'));
c.push(P('**Diagnostic.** Le VAR est stable (racine maximale 0,58 en module inverse). Le test Portmanteau multivarié ne rejette pas l’absence d’autocorrélation résiduelle jusqu’au retard 14 (p = 0,58). La normalité multivariée est rejetée (p < 0,001), et l’effet ARCH persiste dans l’équation de PM2.5 (p = 0,03). Ce sont les mêmes limites que pour le SARIMA. La réplication Python (statsmodels) donne des estimations et des prévisions identiques.'));
c.push(...table([
  ['Cause ↓ / Effet →', 'log PM2.5', 'DEWP', 'PRES', 'WSPM'],
  ['log PM2.5', '—', '0,898', '0,016', '0,569'],
  ['DEWP', '0,084', '—', '0,117', '0,684'],
  ['PRES', '< 0,001', '< 0,001', '—', '< 0,001'],
  ['WSPM', '< 0,001', '< 0,001', '< 0,001', '—'],
], [2.6, 1.5, 1.5, 1.5, 1.5], 'p-values des tests de causalité de Granger (Wald dans le VAR, H0 : absence de causalité). Identiques sous R et Python'));
c.push(B('**Vent et pression → PM2.5** (p < 0,001) : le passé de la météo améliore nettement la prévision de la pollution. C’est physiquement cohérent : les vents et hautes pressions venus du nord dispersent les particules.'));
c.push(B('**PM2.5 → DEWP, WSPM** : non significatif. La pollution n’aide pas à prévoir la météo.'));
c.push(B('**PM2.5 → PRES** (p = 0,016) : aucun mécanisme physique plausible à l’échelle journalière. Il s’agit probablement d’une variable omise commune (le passage d’un front affecte les deux) ou d’un faux positif : avec 12 tests, le seuil de Bonferroni vaut 0,004.'));
c.push(P('La causalité au sens de Granger mesure un **gain de prévisibilité** conditionnel aux variables incluses, et non une causalité structurelle.'));
c.push(P('**Cointégration (Johansen).** Le test porte sur DEWP et PRES, les seules séries ambiguës (PM2.5 est I(0)). Avec urca::ca.jo, il donne : H0 : r = 0 rejetée (trace 221,7 > 20,0 au seuil de 5 %) **et H0 : r ≤ 1 rejetée** (33,6 > 9,2). Python (statsmodels, sans constante dans la relation) conclut de même : 157,4 > 15,5 et 19,4 > 3,8. Le rang est donc **plein**. Cela ne signifie pas qu’il existe deux relations d’équilibre, mais que **les deux séries sont stationnaires** : l’ambiguïté ADF/KPSS venait de leur cycle annuel. Il n’existe donc aucune paire de séries I(1) à cointégrer, et **un VECM n’est pas justifié** sur ces données. Nous rapportons ce résultat négatif plutôt que d’estimer un VECM sans fondement statistique. Le VAR en niveau avec saison exogène est la bonne spécification.'));

c.push(H2('4.3 Volatilité conditionnelle : GARCH'));
c.push(P('L’effet ARCH est vérifié **avant** toute estimation : ARCH-LM sur les résidus du SARIMA retenu, p = 0,009. Un GARCH à moyenne nulle est estimé sur ces résidus, qui représentent les écarts à la tendance, à la saison et à la dynamique de court terme.'));
c.push(...table([
  ['Modèle', 'AIC', 'BIC'],
  ['GARCH(1,1) loi normale', '2 882,1', '2 897,6'],
  ['GARCH(1,1) loi de Student', '2 875,5', '2 896,1'],
  ['GARCH(2,1) loi de Student', '2 875,7', '2 901,5'],
], [4, 2, 2], 'Sélection du modèle de volatilité (package rugarch, critères ramenés à l’échelle usuelle ; arch sous Python donne le même classement)'));
c.push(P('**GARCH(1,1)-Student** est retenu (plus petit BIC). L’ordre supérieur n’apporte rien, et la loi de Student est préférée, ce qui est cohérent avec le rejet de la normalité. Estimations : ω = 0,0062, α = 0,030, β = 0,959, ν = 17,3 (Python : α = 0,030, β = 0,958). La **persistance α + β = 0,99** est très élevée : un choc de variabilité met plusieurs mois à se dissiper.'));
c.push(P('**Diagnostic des résidus standardisés** : ARCH-LM p = 0,66, Ljung-Box sur z² p = 0,68 (retard 7) et 0,39 (retard 14). L’hétéroscédasticité conditionnelle est entièrement absorbée.'));
c.push(...figure('09_volatilite_garch.png', 'Volatilité conditionnelle estimée (bandes : hivers, novembre à février)'));
c.push(P('La volatilité suit un **cycle saisonnier net** : elle monte à chaque automne, culmine en hiver et retombe au printemps. Le maximum absolu se situe entre le 18 décembre 2014 et le 4 janvier 2015, en pleine saison de chauffage et autour du Nouvel An, quand alternent de violents épisodes de smog et des coups de vent. **Limite** : cette régularité et une persistance proche de 1 suggèrent qu’une partie de la « dynamique GARCH » est en réalité une **saison déterministe de la variance**. Un GARCH avec variance saisonnière exogène permettrait de distinguer les deux.'));

// 5. Avancé
c.push(H1('5. Modélisation avancée'));
c.push(H2('5.1 LSTM et GRU'));
c.push(P('**Mise en forme.** Les entrées sont log(PM2.5), DEWP, PRES, WSPM et la position dans l’année (sin, cos), normalisées dans [0, 1] (min-max) avec des bornes calculées **sur le train uniquement**. Les réseaux sont écrits en R avec le package torch (libtorch, sans passer par Python) ; Keras/TensorFlow est utilisé dans la réplication Python. Des fenêtres glissantes de **W = 14 jours** prédisent directement les **H = 7 jours** suivants (sortie multi-horizon).'));
c.push(P('**Hyperparamètres et justification.** La fenêtre de 14 jours couvre la mémoire de 2 à 3 jours vue sur l’ACF, avec une marge pour un éventuel cycle hebdomadaire. Nous utilisons une seule couche récurrente de 32 unités : avec ~1 300 jours d’apprentissage, un réseau plus profond surapprendrait. Le dropout de 0,2 sert de régularisation. L’optimiseur est Adam (taux 10⁻³), avec un arrêt anticipé (patience 10, restauration des meilleurs poids). LSTM et GRU ont une architecture identique ; seule la cellule récurrente change, pour une comparaison équitable. La graine est fixée (42).'));
c.push(...table([
  ['Pli (60 jours)', '1', '2', '3', '4', '5', 'Moyenne ± écart-type'],
  ['LSTM', '114,4', '78,4', '44,7', '40,5', '41,7', '63,9 ± 32,3'],
  ['GRU', '116,0', '79,6', '44,8', '40,7', '42,0', '64,6 ± 32,9'],
], [1.8, 1, 1, 1, 1, 1, 2.4], 'Validation croisée walk-forward (5 plis de 60 jours, équivalent de TimeSeriesSplit) : RMSE en µg/m³'));
c.push(P('La validation croisée est **temporelle** : chaque pli est entraîné sur tout le passé et évalué sur les 60 jours suivants. Il n’y a jamais de k-fold mélangé. Les deux architectures sont **indiscernables** (écart inférieur à 1 µg/m³). En revanche, la RMSE varie de 40 à 116 selon les plis : la difficulté dépend avant tout de la **saison** du pli évalué (plis d’hiver contre plis d’été), bien plus que de l’architecture.'));
c.push(...figure('10_courbes_perte_rnn.png', 'Courbes de perte train / validation de l’entraînement final'));
c.push(P('Les entraînements finaux retiennent les poids des époques 29 (LSTM) et 54 (GRU), arrêtés 10 époques plus tard, avec des pertes de validation de 0,0169 et 0,0167. Les deux courbes descendent ensemble sans divergence : pas de surapprentissage marqué.'));

c.push(H2('5.2 Approche hybride SARIMA + LSTM'));
c.push(P('Suivant Zhang (2003), le SARIMA capte la partie linéaire (tendance, saison, AR(2)), puis un LSTM de même architecture apprend son **erreur de prévision à 1-7 jours**, à partir des 14 derniers jours de données (pollution, météo, saison). La cible est l’erreur de la prévision _dynamique_ du SARIMA à chaque origine du train, c’est-à-dire exactement l’erreur commise en usage réel, et non le simple résidu à un pas. La prévision hybride vaut : prévision SARIMA × exp(correction).'));
c.push(P('**Résultat.** Sur la validation (fin du train : été-automne 2016), le LSTM réduit la variance de l’erreur SARIMA d’environ 36 % (perte de validation 0,64 sur une cible standardisée), en exploitant la météo récente que le SARIMA ignore. Sur le test hivernal, le gain **ne se transfère presque pas** : RMSE 115,3 contre 115,6. Deux raisons à cela : la correction a été apprise sur des erreurs du SARIMA estimé sur ces mêmes jours (légèrement optimistes), et l’erreur hivernale est dominée par des épisodes que la météo passée ne permet pas d’anticiper. Ce résultat est cohérent avec le Ljung-Box : les résidus SARIMA étant blancs, il restait peu de structure à exploiter.'));

c.push(H2('5.3 Prophet'));
c.push(P('Prophet (Meta) est estimé sur log(PM2.5), avec saisons annuelle et hebdomadaire et jours fériés chinois (Nouvel An, fête nationale…). Il fournit une décomposition lisible en environ 7 secondes, mais il n’a **aucune dynamique autorégressive** : sa prévision ne dépend pas des derniers jours observés.'));
c.push(...figure('12_prophet_composantes.png', 'Composantes estimées par Prophet', 480));

// 6. Prévision
c.push(H1('6. Prévision et évaluation'));
c.push(P('**Protocole.** Il y a 141 origines glissantes sur le test : chaque jour à partir duquel 7 jours complets peuvent être prévus. À chaque origine, chaque modèle utilise tout le passé observé et jamais le futur. Les paramètres sont estimés une seule fois sur le train, sans ré-estimation. Les prévisions sont ramenées en µg/m³ par exponentielle et comparées aux observations. La référence minimale est la prévision **naïve** (persistance de la dernière valeur).'));
c.push(...table([
  ['Modèle', 'MSE', 'RMSE', 'MAE', 'MAPE (%)'],
  ['GRU', '12 142', '110,2', '73,6', '81,5'],
  ['LSTM', '12 355', '111,2', '74,1', '80,7'],
  ['VAR(2)', '12 898', '113,6', '74,8', '73,5'],
  ['Hybride SARIMA + LSTM', '13 295', '115,3', '76,3', '74,1'],
  ['SARIMA', '13 364', '115,6', '76,4', '73,7'],
  ['Prophet', '13 614', '116,7', '78,0', '76,1'],
  ['Naïf', '17 480', '132,2', '99,0', '170,8'],
], [3, 1.5, 1.2, 1.2, 1.3], 'Tableau récapitulatif : erreurs sur le test, horizons 1 à 7 confondus (µg/m³). La réplication Python retrouve SARIMA (115,7) et VAR (113,6) ; ses réseaux donnent 111,0 (LSTM) et 111,5 (GRU)'));
c.push(...figure('11_rmse_horizon.png', 'RMSE selon l’horizon de prévision', 560));
c.push(P('**Lecture.**'));
c.push(B('Tous les modèles battent nettement la prévision naïve sur l’ensemble de l’horizon (RMSE 110 à 117 contre 132, MAPE ~75 % contre 171 %).'));
c.push(B('**À un jour**, le VAR est le meilleur (90,6 µg/m³, juste devant le GRU à 91,4), et la prévision naïve (94,3) fait mieux que le SARIMA (98,2) : la persistance est une référence difficile à battre à très court terme.'));
c.push(B('**À partir de 3 jours, toutes les erreurs plafonnent.** Les modèles reviennent vers leur moyenne conditionnelle, et la prévisibilité est pratiquement épuisée. Prophet, sans dynamique, est plat sur tout l’horizon.'));
c.push(B('Les RNN gagnent sur la RMSE (meilleurs aux horizons 3-7) mais perdent sur la MAPE : ils prévoient mieux les pics et moins bien les journées propres.'));
c.push(B('En absolu, les erreurs sont élevées. Le test couvre uniquement l’hiver, la saison la plus volatile, et une MAPE de ~75 % signifie qu’aucun modèle ne prévoit bien les épisodes de smog au-delà de 2-3 jours.'));
c.push(P('**Test de Diebold-Mariano.** La perte est quadratique, moyennée sur les 7 horizons. Les 141 origines se chevauchent, d’où une variance de type Newey-West (H − 1 retards) et la correction de petit échantillon de Harvey et al. (1997).'));
c.push(...table([
  ['', 'SARIMA', 'VAR', 'LSTM', 'GRU', 'Hybride', 'Prophet'],
  ['Naïf', '< 0,001', '< 0,001', '< 0,001', '< 0,001', '< 0,001', '< 0,001'],
  ['SARIMA', '—', '< 0,001', '< 0,001', '< 0,001', '< 0,001', '0,446'],
  ['VAR', '', '—', '< 0,001', '0,003', '< 0,001', '0,019'],
  ['LSTM', '', '', '—', '0,043', '< 0,001', '< 0,001'],
  ['GRU', '', '', '', '—', '< 0,001', '< 0,001'],
  ['Hybride', '', '', '', '', '—', '0,330'],
], [1.4, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2], 'p-values du test de Diebold-Mariano (H0 : précision égale)'));
c.push(P('Le gain sur la prévision naïve est **réel**. SARIMA et Prophet sont indiscernables (p = 0,45), de même que l’hybride et Prophet (p = 0,33). Presque toutes les autres paires sont « significatives », y compris LSTM contre GRU (p = 0,04) pour 1 µg/m³ d’écart, et l’hybride contre le SARIMA pour 0,3 µg/m³. **Il faut le lire avec prudence** : des prévisions très corrélées rendent la différence des pertes très stable, et un écart minuscule devient statistiquement significatif sans être pratiquement significatif. De plus, les 141 origines ne couvrent qu’un seul hiver.'));
c.push(H2('6.1 Choix du modèle'));
c.push(...table([
  ['Modèle', 'RMSE', 'Interprétabilité', 'Coût', 'Intervalles'],
  ['GRU / LSTM', '110,2 / 111,2', 'Faible (boîte noire)', '~45-55 s par entraînement (CPU) ; dépend de la graine', 'Non'],
  ['VAR(2)', '113,6', 'Bonne : rôle explicite du vent et de la pression', '< 1 s', 'Oui'],
  ['Hybride', '115,3', 'Moyenne', '~1 min', 'Partiels'],
  ['SARIMA', '115,6', 'Très bonne', 'Quelques secondes', 'Oui (couverture 93,1 %)'],
  ['Prophet', '116,7', 'Bonne (composantes)', '~7 s', 'Oui'],
], [1.8, 1.4, 2.6, 2.6, 1.6], 'Comparaison détaillée : performance, interprétabilité et coût'));
c.push(P('**Recommandation.** Pour un usage d’anticipation des pics (alerte à J+1 à J+3), le **VAR(2)** est le meilleur compromis. Il est le plus précis à un jour et à seulement 3 % de la RMSE globale du meilleur réseau (GRU) ; il est interprétable, fournit des intervalles et ne coûte presque rien. Le gain des réseaux récurrents est statistiquement détectable mais pratiquement négligeable. Il se paie en interprétabilité, en absence d’intervalles et en instabilité entre plis. Au-delà de 3 jours, aucun modèle n’est fiable sans prévisions météorologiques en entrée.'));

// 7. Interprétation
c.push(H1('7. Interprétation des résultats'));
c.push(P('Cette section relie les résultats statistiques au phénomène physique et à leur usage pour un système d’alerte. Elle répond à quatre questions : que révèle la série sur la pollution à Pékin, quel est le rôle de la météo, que dit la variabilité sur le risque, et que signifient les performances obtenues.'));

c.push(H2('7.1 Ce que révèle la série sur le phénomène'));
c.push(B('**Une pollution par épisodes de 2 à 3 jours.** La structure AR(2) (φ₁ = 0,60, φ₂ = −0,18) traduit un mécanisme d’accumulation puis de rupture. Par temps stagnant, les particules s’accumulent d’un jour à l’autre : c’est la persistance positive au retard 1. L’épisode est ensuite interrompu brutalement par un changement de masse d’air, d’où le coefficient négatif au retard 2. Au-delà de 3 jours, la concentration d’un jour ne dit presque plus rien de celle du jour suivant.'));
c.push(B('**Un phénomène multiplicatif.** La transformation logarithmique rend la série symétrique et stable. Cela signifie que les chocs agissent en proportion du niveau : une même situation météorologique fait varier la pollution d’un pourcentage comparable, que l’air soit propre ou déjà chargé.'));
c.push(B('**Une saisonnalité de la variabilité plutôt que du niveau.** La médiane mensuelle varie peu, et les termes de Fourier sont non significatifs une fois la dynamique AR prise en compte. En revanche, la dispersion explose en hiver. L’hiver pékinois n’est donc pas uniformément pollué : il alterne des épisodes extrêmes (chauffage au charbon, inversions thermiques) et des journées très propres après les vents du nord.'));
c.push(B('**Une amélioration de long terme, à interpréter avec prudence.** La tendance baisse d’environ 25 % entre 2013 et fin 2015 (coefficient de tendance du SARIMA : −0,096 par an en log, soit environ −9 % par an, p = 0,005), puis remonte légèrement en 2016. Cette évolution est cohérente avec le plan national d’action de 2013, mais une série unique ne permet pas d’isoler l’effet de la politique de celui des conditions météorologiques de chaque année.'));

c.push(H2('7.2 La météo, moteur de la pollution à court terme'));
c.push(P('Les tests de Granger montrent un sens unique : **le vent et la pression précèdent la pollution** (p < 0,001), alors que la pollution n’aide pas à prévoir le vent ni l’humidité. Ce résultat est cohérent avec la physique de l’atmosphère : un vent soutenu disperse les particules, et les changements de pression accompagnent les passages de fronts qui renouvellent la masse d’air. À l’inverse, une situation sans vent favorise l’accumulation.'));
c.push(P('L’humidité (DEWP) n’apporte pas d’information significative au seuil de 5 % (p = 0,084). Cela ne signifie pas qu’elle est sans effet : elle est fortement corrélée à la pression (−0,79), qui capte probablement une partie de son influence. **Conséquence pratique** : prévoir la pollution à quelques jours revient en grande partie à prévoir la météo, ce qui explique les limites observées en section 6.'));

c.push(H2('7.3 La variabilité : un risque qui change avec les saisons'));
c.push(P('Le GARCH(1,1)-Student montre que l’incertitude elle-même est prévisible : une période agitée annonce d’autres jours agités, et cette « nervosité » persiste plusieurs mois (α + β = 0,99), avec un maximum en décembre 2014 et janvier 2015. Pour un décideur, cela a deux conséquences.'));
c.push(B('Une prévision d’hiver est **intrinsèquement moins fiable** qu’une prévision d’été : la même méthode commet des erreurs presque trois fois plus grandes (RMSE de 40 en été contre 115 en hiver en validation croisée).'));
c.push(B('Un intervalle de prévision à largeur constante est **trop étroit en hiver et trop large en été**. La couverture observée de 93,1 % au lieu de 95 % en est le signe. Un système d’alerte devrait élargir ses marges d’incertitude pendant la saison de chauffage.'));

c.push(H2('7.4 Ce que signifient les performances'));
c.push(...table([
  ['Modèle', 'RMSE à 1 jour', 'RMSE à 3 jours', 'RMSE à 7 jours'],
  ['Prévision naïve', '94,3', '130,8', '142,7'],
  ['VAR(2)', '90,6', '116,6', '118,3'],
  ['GRU', '91,4', '112,9', '114,2'],
  ['SARIMA', '98,2', '118,9', '118,4'],
  ['Prophet', '116,7', '116,7', '116,7'],
], [3, 2, 2, 2], 'Évolution de l’erreur selon l’horizon de prévision (µg/m³)'));
c.push(B('**À un jour, la persistance est difficile à battre.** La pollution de demain ressemble beaucoup à celle d’aujourd’hui : le meilleur modèle (VAR) ne gagne que 4 % sur la prévision naïve. Son apport vient de la météo du jour, qui annonce un éventuel changement.'));
c.push(B('**De 2 à 7 jours, les modèles apportent une vraie valeur**, non pas en prévoyant mieux les épisodes, mais en évitant l’erreur de la persistance : ils reviennent progressivement vers le niveau moyen de la saison, alors que la prévision naïve prolonge une situation qui a déjà changé. À 7 jours, l’écart atteint 17 % (118 contre 143).'));
c.push(B('**Au-delà de 3 jours, toutes les erreurs plafonnent** et les modèles convergent vers la prévision de Prophet, qui n’utilise que la saison. La prévision se réduit alors à une « climatologie » : le niveau typique de la période de l’année.'));
c.push(B('**Les modèles se valent parce que la limite vient de l’information, pas de la méthode.** La part imprévisible de la pollution correspond aux changements de temps à venir, qu’aucun modèle ne connaît. Un réseau de neurones plus complexe ne peut pas extraire une information absente des données.'));
c.push(B('**Le choix de la métrique dépend de l’usage.** Les réseaux récurrents ont la meilleure RMSE, qui pénalise les grosses erreurs sur les pics, mais la plus mauvaise MAPE parmi les modèles (81 % contre 74 % pour le VAR et le SARIMA) : ils sont moins précis sur les journées propres. Pour une alerte sanitaire, manquer un pic est plus grave qu’une erreur sur une journée propre, ce qui favorise la RMSE. La MAPE élevée (~75 %) est par ailleurs gonflée par les journées très propres, où une petite erreur absolue représente un fort pourcentage.'));
c.push(B('**L’échec de l’hybride en hiver est instructif.** La correction apprise par le LSTM réduit la variance de l’erreur de 36 % sur la fin de l’été et de l’automne 2016, mais presque pas en hiver. La partie non linéaire de l’erreur dépend du régime saisonnier : ce qui a été appris en été ne se transpose pas à l’hiver.'));

c.push(H2('7.5 Implications pour un système d’alerte'));
c.push(B('**Horizon utile : 1 à 2 jours.** C’est la fenêtre où les modèles disposent d’une information réelle. Au-delà, une alerte ne devrait pas reposer sur ces seuls modèles.'));
c.push(B('**Annoncer un risque plutôt qu’une valeur.** Avec une erreur moyenne d’environ 75 µg/m³ en hiver, annoncer une concentration précise serait trompeur. Il est plus honnête d’annoncer une probabilité de dépasser un seuil sanitaire, à partir des intervalles du VAR élargis en hiver.'));
c.push(B('**Privilégier un modèle explicable.** Un responsable public doit pouvoir justifier une alerte (« le vent tombe, la pression monte ») : le VAR le permet, un réseau de neurones non.'));
c.push(B('**Améliorer l’information plutôt que le modèle.** Le gain le plus important viendrait des **prévisions météorologiques** (vent, pression, inversions thermiques) utilisées comme variables d’entrée, comme dans les systèmes opérationnels, ainsi que de données horaires et de plusieurs stations.'));

// 8. LLM
c.push(H1('8. IA générative et LLM'));
c.push(P('Cette section suit le protocole détaillé dans le fichier annexes/llm_prompts.md. Les trois prompts ont été soumis le 29/11/2026 à **Claude Opus 5.5 (Anthropic)**, chacun par un agent distinct ne disposant d’aucun contexte sur le projet, ni d’outil, ni d’accès aux fichiers : c’est l’équivalent de trois conversations neuves. Les réponses sont reproduites intégralement dans ce fichier, et l’explication pour le décideur figure en annexe B. L’interprétation de référence (« étape 0 ») a été rédigée **avant** toute sollicitation du LLM, avec l’aide de l’assistant IA du projet (voir 8.5).'));

c.push(H2('8.1 Hypothèses de modèles générées par le LLM'));
c.push(P('Le LLM ne reçoit que les statistiques descriptives et les tests de stationnarité. Il propose 13 hypothèses classées par priorité : transformation log ou Box-Cox, d = 0 avec tendance déterministe, saison annuelle en termes de Fourier, ARMA d’ordre 1 à 3, régression dynamique ou ARDL avec la météo, VAR et causalité de Granger, VECM seulement si DEWP et PRES sont I(1), GARCH(1,1) à loi de Student, réseaux récurrents de petite taille, hybride de Zhang et test de Diebold-Mariano.'));
c.push(B('**Convergences.** Sans connaître nos résultats, le LLM retrouve presque toute notre démarche : refus explicite de différencier (« une différence première créerait une racine unitaire MA »), DEWP et PRES « probablement stationnaires autour d’un cycle annuel » (ce que confirme notre test de Johansen), AR d’ordre 2 attendu dans la fourchette annoncée, loi de Student pour le GARCH. Il anticipe même la limite que nous avons trouvée : une possible **variance saisonnière déterministe**.'));
c.push(B('**Divergences.** Il propose un ARFIMA, au motif qu’un ADF et un KPSS qui rejettent ensemble signaleraient une mémoire longue. Sur nos données, le KPSS ne rejette plus une fois la tendance prise en compte, et l’ACF s’annule après 2 retards : l’hypothèse ne tient pas. Il attribue aussi la tendance « probablement » aux politiques publiques, ce que la série seule ne permet pas d’établir.'));
c.push(B('**Apports.** Il suggère des pistes que nous n’avons pas testées et qui sont pertinentes : Box-Cox à λ estimé, modèles à changement de régime (accumulation et dispersion), ARDL avec bounds test, gradient boosting comme référence.'));

c.push(H2('8.2 Vulgarisation pour un décideur'));
c.push(P('L’explication (annexe B) est claire, structurée et utile : elle met en avant l’essentiel (tous les modèles battent la méthode simple, mais l’erreur reste élevée), recommande un modèle simple et explicable, distingue correctement « aider à prévoir » et « relation de cause à effet », et conseille de raisonner en probabilités de dépassement de seuil. Elle signale d’elle-même le test sur un seul hiver.'));
c.push(P('Elle contient toutefois des écarts aux chiffres et des affirmations non étayées. La réduction d’erreur annoncée (« 13 à 17 % ») va en réalité de 11,7 % à 16,6 %. Deux affirmations exactes sur nos données n’étaient appuyées par rien dans le prompt : l’erreur « comparable aux niveaux mesurés en hiver », et la meilleure fiabilité à 1-2 jours qu’à 7 jours. Le titre « Les fourchettes de prévision sont fiables » simplifie trop : la couverture de 93,1 % masque des intervalles trop étroits en hiver. Enfin, « l’hybride n’apporte rien » est juste en pratique, mais pas au sens strict (0,3 µg/m³ de gain).'));

c.push(H2('8.3 Recommandations de gestion et limites'));
c.push(P('Le LLM formule huit recommandations, chacune avec ses limites et ses risques : publier des probabilités plutôt que des valeurs, dispositif gradué (vigilance à J+3–J+7, alerte à J+1–J+2), vigilance fondée sur les indicateurs météo de stagnation, seuils d’alerte plus bas pour les personnes vulnérables, mesures temporaires graduées selon leur coût, mise à jour quotidienne avec les observations, préparation saisonnière de l’hiver, et évaluation adaptée à la décision avant tout usage opérationnel. Les limites formulées sont nombreuses et pertinentes : effet « crier au loup », air intérieur, inégalités, effets de report, sources régionales des particules.'));
c.push(P('**Nos compléments critiques.**'));
c.push(B('La MAPE de 75 % est prise au pied de la lettre, alors qu’elle est gonflée par les journées très propres (une erreur de 10 µg/m³ sur une journée à 10 µg/m³ compte pour 100 %). Pour un système d’alerte, des taux de détection par seuil seraient plus pertinents ; notre étude ne les calcule pas, et c’est une limite que le LLM met justement en avant.'));
c.push(B('Son doute sur l’horizon J+1 est en partie fondé : l’erreur croît bien avec l’horizon (VAR : 90,6 à J+1, 118,3 à J+7), ce qui justifie le dispositif gradué, mais le gain sur la persistance n’est que de 4 % à J+1.'));
c.push(B('Sa réserve sur l’usage de la météo « observée » le jour prévu ne s’applique pas à notre étude, dont les modèles n’utilisent que des valeurs passées.'));
c.push(B('Il affirme des faits extérieurs sans source (seuils de 75, 150 et 250 µg/m³, hausses de plus de 200 µg/m³ en 24 h, vent du sud venant du Hebei, baisse des émissions depuis le plan d’action). Ils sont plausibles mais doivent être vérifiés avant d’être cités.'));

c.push(H2('8.4 Comparaison interprétation humaine / LLM'));
c.push(...table([
  ['Point vérifié', 'Nos résultats', 'Réponse du LLM'],
  ['Différenciation', 'd = 0', 'Conforme : refuse de différencier'],
  ['VECM', 'Rang plein : pas de VECM', 'Conforme : VECM seulement si I(1)'],
  ['Meilleur modèle', 'VAR, à 3 % du GRU', 'Conforme : modèle simple et explicable'],
  ['Granger', 'Gain de prévisibilité', 'En partie : mécanisme de la pression affirmé'],
  ['Chiffres', 'Seuls ceux du prompt', 'Écarts : « 13 à 17 % », seuils non fournis'],
  ['Erreur de 75 %', 'Élevée', 'Conforme : « l’erreur reste élevée »'],
  ['Tendance', 'Compatible avec la politique, non prouvée', 'En partie : lien avec la politique suggéré'],
  ['Période de test', 'Un seul hiver', 'Conforme : limite signalée'],
  ['Intervalles', '93,1 %, trop étroits en hiver', 'En partie : jugés « fiables »'],
  ['GARCH', 'Persistance ou saison de la variance', 'Conforme : variance saisonnière proposée'],
], [2, 3, 4], 'Grille de vérification des réponses du LLM (détail et citations dans annexes/llm_prompts.md)', true));
c.push(P('**Bilan.** Le LLM, sans accès aux données, retrouve l’essentiel de la stratégie économétrique et formule des limites de gestion plus riches que les nôtres. Ses défauts ne sont pas des erreurs de méthode grossières, mais des **affirmations non étayées** : chiffres approximatifs, faits extérieurs présentés comme acquis, mécanismes causaux plausibles mais non démontrés. Un lecteur non averti ne pourrait pas distinguer ces affirmations des résultats réellement établis. **Limite de l’exercice** : le LLM consulté est de la même famille que l’assistant qui a aidé à réaliser le projet ; une comparaison avec un second LLM (ChatGPT, Gemini) renforcerait l’indépendance du jugement.'));

c.push(H2('8.5 Apport des LLM dans ce projet'));
c.push(P('**Déclaration d’usage.** Ce projet a été réalisé avec l’aide importante d’un assistant IA, **Claude Code (Anthropic, modèle Claude Opus 5.5)**. L’assistant a écrit et corrigé le code R et Python, exécuté les analyses, et rédigé ce rapport, l’interprétation de référence de l’étape 0 et le guide de révision de l’équipe. L’équipe a dirigé le travail et fixé les objectifs et les choix (langage principal R, contenu du rapport).'));
c.push(P('**Gains.** Un temps considérable sur l’écriture du code standard (boucles de prévision, tableaux, graphiques), sur la double implémentation R et Python, et sur la mise en forme.'));
c.push(P('**Erreurs qu’il a fallu détecter.** Plusieurs erreurs plausibles, qui ne faisaient pas planter le code, ont été repérées en examinant les **résultats** :'));
c.push(B('une détection de valeurs aberrantes (IQR des résidus d’une STL robuste) qui déclarait 45 % des jours aberrants ;'));
c.push(B('un test de Granger bivarié qui ignorait la saison commune et rendait toutes les p-values nulles ;'));
c.push(B('des degrés de liberté du test de Ljung-Box mal calculés sous R, qui produisaient des p-values manquantes ;'));
c.push(B('un plantage de l’entraînement des réseaux sous R quand le dernier lot ne contenait qu’un seul exemple.'));

// 8. Discussion
c.push(H1('9. Discussion critique'));
c.push(H2('9.1 Limites des modèles'));
c.push(...table([
  ['Hypothèse ou limite', 'Diagnostic', 'Conséquence'],
  ['Normalité des résidus', 'Jarque-Bera p < 0,001 (SARIMA, VAR)', 'Intervalles approximatifs : couverture 93,1 %'],
  ['Variance constante', 'ARCH-LM p = 0,009 (SARIMA), 0,03 (VAR)', 'Intervalles trop étroits en hiver, trop larges en été'],
  ['GARCH stationnaire', 'α + β = 0,99', 'Possible saison de la variance mal spécifiée'],
  ['Stabilité temporelle', 'Tendance −25 % puis remontée', 'Rupture de politique non modélisée'],
  ['Représentativité du test', 'Un seul hiver (147 jours)', 'Classement non garanti sur une autre période'],
  ['Information disponible', 'Pas de météo future', 'Prévisions non informatives au-delà de 3 jours'],
  ['Stabilité des RNN', 'Écart-type de CV ≈ 32 µg/m³', 'Résultats sensibles à la graine et au découpage'],
], [2.6, 3, 3.4], 'Principales limites identifiées'));
c.push(P('S’y ajoutent l’agrégation journalière (qui efface les pics horaires, pertinents pour la santé), l’interpolation des 2,3 % de jours manquants, l’étude d’une seule station et l’absence de ré-estimation glissante des paramètres. La piste d’amélioration la plus prometteuse est d’introduire les **prévisions** météorologiques (vent, pression, inversions) comme variables exogènes : c’est ainsi que fonctionnent les systèmes d’alerte opérationnels.'));
c.push(H2('9.2 IA générative pour l’analyse de séries temporelles environnementales'));
c.push(P('**Avantages.** Les LLM font gagner du temps sur le code standard (boucles de prévision, tableaux, syntaxe R et Python) et sur la reformulation pour un public non spécialiste. Ils servent aussi de liste de contrôle méthodologique (tests à ne pas oublier).'));
c.push(P('**Inconvénients.** Un LLM n’a pas accès aux données : toute p-value ou métrique qu’il cite sans l’avoir reçue est inventée. Il tend à appliquer des recettes générales (différencier, choisir un LSTM) même quand les diagnostics disent l’inverse. Il présente facilement des corrélations comme des causes. Surtout, il produit du code plausible qui s’exécute sans erreur mais donne des résultats faux : seul l’examen critique des **résultats** les révèle. Dans le domaine environnemental, des recommandations sanitaires fondées sur des prévisions à 75 % d’erreur relative engagent des décisions publiques, et la tendance du LLM à sur-affirmer la fiabilité est un risque réel.'));
c.push(P('**Ce que nous avons observé (section 8).** Le LLM consulté sans contexte a proposé une démarche très proche de la nôtre et des limites de gestion plus riches que celles que nous avions formulées : il est réellement utile comme liste de contrôle et comme contradicteur. Ses défauts sont plus difficiles à repérer qu’une erreur de méthode : des chiffres approximatifs (« 13 à 17 % » au lieu de 11,7 à 16,6 %), des faits extérieurs affirmés sans source, des mécanismes causaux présentés comme acquis. Dans le code, les erreurs les plus graves du projet ne provoquaient aucun message d’erreur. Notre règle pratique : toute affirmation d’un LLM doit pouvoir être rattachée à un résultat du notebook, sinon elle est traitée comme une hypothèse à vérifier.'));

// 9. Conclusion
c.push(H1('10. Conclusion'));
c.push(P('La PM2.5 journalière à Dongsi est une série **stationnaire autour d’une tendance** décroissante (−9 % par an environ), avec une mémoire courte de type AR(2) et une **variance fortement saisonnière** : la volatilité explose chaque hiver. La météo, en particulier le vent et la pression, précède la pollution au sens de Granger. Les séries météorologiques ambiguës se révèlent stationnaires (rang de Johansen plein), ce qui exclut un VECM. Le GARCH(1,1)-Student absorbe entièrement l’hétéroscédasticité conditionnelle.'));
c.push(P('En prévision, tous les modèles battent nettement la persistance, mais ils restent proches les uns des autres (RMSE de 110 à 117 µg/m³). La prévisibilité s’épuise en 2 à 3 jours. Le **VAR(2)** offre le meilleur compromis précision-interprétabilité-coût. Les réseaux récurrents et l’approche hybride n’apportent qu’un gain marginal sur cet hiver de test. Conformément à l’esprit du projet, la valeur de cette étude tient moins au classement des modèles qu’aux diagnostics qui expliquent **pourquoi** ils se valent : l’information manquante est la météo future, et aucun modèle ne la remplace.'));

// Annexes
c.push(H1('Annexes'));
c.push(H2('A. Fichiers livrés et reproductibilité'));
c.push(B('**notebook_R.Rmd** (et notebook_R.html rendu) : **notebook principal**, étude complète (sections 1 à 6 : données, exploration, SARIMA, VAR, Granger, Johansen, GARCH, LSTM/GRU, hybride, Prophet, métriques, Diebold-Mariano). Exécution de bout en bout en ~14 minutes, graine fixée à 42. Produit toutes les figures du rapport (dossier figures/).'));
c.push(B('notebook_python.ipynb : réplication Python de l’étude (socle et partie avancée), exécution en ~4 minutes ; figures dans figures_python/.'));
c.push(B('requirements.txt : versions exactes Python 3.14.4 (statsmodels 0.15.0, pmdarima 2.1.1, arch 8.0.0, tensorflow 2.22.0rc0, prophet 1.4.0, pandas 3.0.6, numpy 2.5.3, scikit-learn 1.9.1).'));
c.push(B('R 4.6.0 : forecast 9.0.2, tseries 0.10-63, urca 1.3-4, vars 1.6-1, rugarch 1.5-6, FinTS 0.4-9, lmtest 0.9-40, moments 0.14.1, torch 0.17.0, prophet 1.1.7, rmarkdown 2.31.'));
c.push(B('annexes/llm_prompts.md : prompts, réponses intégrales du LLM et grille de comparaison. notes_limites.md : discussion détaillée des limites.'));
c.push(H2('B. Explication vulgarisée générée par le LLM'));
c.push(new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: 'Réponse intégrale de Claude Opus 5.5 au prompt 2 (29/11/2026), reproduite sans retouche. Le prompt figure dans annexes/llm_prompts.md.', italics: true })] }));
c.push(P('**Note : prévoir la pollution aux particules fines (PM2.5) à Dongsi, de 1 à 7 jours à l’avance**'));
c.push(P('**1. Le message principal**'));
c.push(P('Les modèles testés prévoient mieux que la méthode la plus simple, qui consiste à dire que demain ressemblera à aujourd’hui. Ils réduisent l’erreur d’environ 13 à 17 %, et ce gain est statistiquement solide : il n’est pas dû au hasard. Mais **l’erreur reste élevée**. Elle est en moyenne d’environ 110 µg/m³, soit un ordre de grandeur comparable aux niveaux mesurés en hiver à Pékin. Exprimée en pourcentage, elle tourne autour de 75 à 80 % de la valeur réelle. Ces outils indiquent bien la tendance et les épisodes probables. Ils ne donnent pas un chiffre précis plusieurs jours à l’avance.'));
c.push(P('**2. Quel modèle choisir ?**'));
c.push(B('Les écarts entre modèles sont **faibles** : de 110 à 117 µg/m³ selon le modèle. Le test réalisé montre que tous les modèles battent la méthode simple. Il ne montre pas que les réseaux de neurones (GRU, LSTM) battent nettement les méthodes classiques. SARIMA et Prophet, par exemple, sont statistiquement équivalents.'));
c.push(B('Les deux façons de mesurer l’erreur ne donnent pas le même classement :'));
c.push(B('Les réseaux de neurones font les plus petites erreurs « en valeur absolue ». Cette mesure pénalise fortement les grosses erreurs, donc ils se trompent un peu moins lors des pics.', 1));
c.push(B('Le modèle VAR, qui combine pollution et météo, fait la plus petite erreur « relative ». Il se trompe moins en proportion, notamment les jours peu pollués.', 1));
c.push(B('Le modèle hybride (SARIMA + LSTM) est plus complexe, mais il **n’apporte rien**.'));
c.push(B('**En pratique** : un modèle simple et explicable (SARIMA ou VAR) fait presque aussi bien qu’un réseau de neurones. Il coûte moins cher à faire tourner et il est plus facile à justifier publiquement.'));
c.push(P('**3. La météo est un levier de prévision**'));
c.push(P('Le vent et la pression atmosphérique des jours précédents améliorent nettement la prévision. Cela confirme ce que l’on sait : le vent disperse les particules, et les situations de haute pression les bloquent au sol. Ce résultat montre que la météo **aide à prévoir**. Il ne mesure pas, à lui seul, une relation de cause à effet. **Recommandation** : brancher les prévisions météorologiques officielles sur le système de prévision de la pollution.'));
c.push(P('**4. L’incertitude n’est pas constante**'));
c.push(P('Les périodes agitées, avec de fortes variations d’un jour à l’autre, **durent longtemps** une fois installées. L’hiver 2014-2015 en a été le pic. Concrètement, quand la pollution devient instable, il faut s’attendre à ce que l’incertitude reste forte pendant des semaines et adapter la vigilance en conséquence.'));
c.push(P('**5. Les fourchettes de prévision sont fiables**'));
c.push(P('En plus d’un chiffre, le modèle SARIMA donne une fourchette censée contenir la vraie valeur 95 fois sur 100. Elle l’a contenue 93 fois sur 100. C’est très proche de l’objectif, avec une légère tendance à l’optimisme. **C’est l’information la plus utile pour décider.** Il vaut mieux raisonner sur une phrase du type « il y a X % de risque de dépasser le seuil d’alerte » que sur une valeur unique.'));
c.push(P('**6. Limites à garder en tête**'));
c.push(B('L’évaluation porte sur **un seul hiver** (141 prévisions) et une seule station. Il faut la confirmer sur d’autres années et d’autres sites.'));
c.push(B('La précision diminue à mesure qu’on prévoit plus loin dans le temps. La prévision à 1 ou 2 jours est nettement plus fiable que celle à 7 jours.'));
c.push(P('**En résumé pour l’action**'));
c.push(B('Utiliser un modèle simple, nourri par la météo.'));
c.push(B('Communiquer sous forme de fourchettes et de probabilités de dépasser le seuil d’alerte.'));
c.push(B('Déclencher les mesures à court terme (1 à 3 jours).'));
c.push(B('Utiliser l’horizon de 7 jours seulement comme pré-alerte.'));
c.push(H2('C. Glossaire'));
c.push(...table([
  ['Terme', 'Définition'],
  ['Série temporelle', 'Suite de mesures ordonnées dans le temps (ici, une valeur de PM2.5 par jour).'],
  ['PM2.5', 'Particules de diamètre inférieur à 2,5 µm, mesurées en µg/m³ ; elles pénètrent profondément dans les poumons.'],
  ['Transformation logarithmique', 'Atténue les pics et rend la distribution plus symétrique ; une variation en log correspond à une variation en pourcentage.'],
  ['Stationnarité', 'Propriété d’une série dont le niveau moyen et la variabilité ne dérivent pas dans le temps ; condition de la plupart des modèles classiques.'],
  ['Tests ADF et KPSS', 'Deux tests de stationnarité aux hypothèses opposées (ADF : racine unitaire ; KPSS : stationnarité), utilisés ensemble.'],
  ['Différenciation (d)', 'Remplacer la série par ses variations d’un jour à l’autre ; inutile ici (d = 0).'],
  ['ACF / PACF', 'Corrélation de la série avec son propre passé, totale (ACF) ou nette des retards intermédiaires (PACF) ; servent à choisir les ordres du modèle.'],
  ['AR, ARIMA, SARIMA', 'Modèles où la valeur du jour dépend des valeurs passées (AR) et des erreurs passées (MA) ; le S ajoute un cycle saisonnier.'],
  ['Termes de Fourier', 'Paires sinus/cosinus qui représentent une saison annuelle lisse avec peu de paramètres.'],
  ['VAR', 'Modèle où plusieurs séries (pollution et météo) s’expliquent mutuellement par leurs valeurs passées.'],
  ['Causalité de Granger', 'X cause Y au sens de Granger si le passé de X améliore la prévision de Y ; ce n’est pas une preuve de causalité physique.'],
  ['Cointégration, Johansen, VECM', 'Relation d’équilibre de long terme entre séries non stationnaires, testée par Johansen et modélisée par un VECM si elle existe.'],
  ['ARCH / GARCH', 'Modèles de la volatilité : la dispersion du jour dépend des chocs et de la dispersion passés.'],
  ['LSTM / GRU', 'Réseaux de neurones récurrents qui lisent une fenêtre de jours passés et apprennent des relations non linéaires.'],
  ['Validation walk-forward', 'Validation croisée qui respecte l’ordre du temps : apprentissage sur le passé, évaluation sur la période suivante.'],
  ['Modèle hybride', 'Combinaison d’un modèle linéaire (SARIMA) et d’un réseau de neurones qui corrige ses erreurs.'],
  ['Prophet', 'Modèle de Meta qui décompose la série en tendance, saisons et effets des jours fériés.'],
  ['RMSE, MAE, MAPE', 'Erreurs moyennes de prévision : racine de l’erreur quadratique (pénalise les gros écarts), erreur absolue, erreur relative en %.'],
  ['Test de Diebold-Mariano', 'Test statistique qui compare la précision de deux modèles de prévision.'],
  ['Prévision naïve', 'Référence minimale : la valeur de demain est supposée égale à celle d’aujourd’hui.'],
], [2.6, 7], 'Glossaire des principaux termes techniques', true));
c.push(H2('D. Références'));
c.push(P('Zhang, S., Guo, B., Dong, A., He, J., Xu, Z., Chen, S. X. (2017). Cautionary tales on air-quality improvement in Beijing. _Proceedings of the Royal Society A_, 473(2205). Données : UCI Machine Learning Repository, jeu n° 501.'));
c.push(P('Zhang, G. P. (2003). Time series forecasting using a hybrid ARIMA and neural network model. _Neurocomputing_, 50, 159-175.'));
c.push(P('Diebold, F. X., Mariano, R. S. (1995). Comparing predictive accuracy. _Journal of Business & Economic Statistics_, 13(3), 253-263. Harvey, D., Leybourne, S., Newbold, P. (1997). Testing the equality of prediction mean squared errors. _International Journal of Forecasting_, 13(2), 281-291.'));
c.push(P('Hyndman, R. J., Athanasopoulos, G. (2021). _Forecasting: Principles and Practice_ (3e éd.). OTexts.'));

// ---------- document ----------
const doc = new Document({
  creator: 'Arij Tiss, Achraf Gharbi, Iyed Ouerghi',
  title: 'Prévoir la pollution aux particules fines à Pékin',
  styles: {
    default: { document: { run: { font: 'Calibri', size: 22 } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: 'Calibri', size: 32, bold: true, color: '1F3864' },
        paragraph: { spacing: { before: 360, after: 160 }, keepNext: true, outlineLevel: 0,
          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '1F3864', space: 4 } } } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: 'Calibri', size: 26, bold: true, color: '2E5597' },
        paragraph: { spacing: { before: 240, after: 120 }, keepNext: true, outlineLevel: 1 } },
      // sommaire plus compact : il tient sur une page sans déborder (sinon page blanche avant l'introduction)
      { id: 'TOC1', name: 'toc 1', basedOn: 'Normal', next: 'Normal',
        run: { font: 'Calibri', size: 21, bold: true }, paragraph: { spacing: { before: 60, after: 20 } } },
      { id: 'TOC2', name: 'toc 2', basedOn: 'Normal', next: 'Normal',
        run: { font: 'Calibri', size: 20 }, paragraph: { spacing: { before: 0, after: 20 }, indent: { left: 300 } } },
      { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: 'Calibri', size: 23, bold: true, color: '2E5597' },
        paragraph: { spacing: { before: 180, after: 80 }, keepNext: true, outlineLevel: 2 } },
    ],
  },
  numbering: { config: [{ reference: 'puces', levels: [
    { level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } },
    { level: 1, format: LevelFormat.BULLET, text: '–', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 1080, hanging: 270 } } } },
  ] }] },
  features: { updateFields: true },
  sections: [{
    properties: { titlePage: true, page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } },
    // en-tête et pied de page sur toutes les pages sauf la page de titre
    headers: {
      default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT,
        border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: 'BFBFBF', space: 4 } },
        children: [new TextRun({ text: 'Prévision de la PM2.5 à Pékin (station Dongsi) — Mini-projet Séries Temporelles', size: 16, color: '808080' })] })] }),
      first: new Header({ children: [new Paragraph({ children: [] })] }),
    },
    footers: {
      default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: 'Page ', size: 18, color: '808080' }), new TextRun({ children: [PageNumber.CURRENT], size: 18, color: '808080' }),
          new TextRun({ text: ' sur ', size: 18, color: '808080' }), new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 18, color: '808080' })] })] }),
      first: new Footer({ children: [new Paragraph({ children: [] })] }),
    },
    children: c,
  }],
});
Packer.toBuffer(doc).then((buf) => { fs.writeFileSync(OUT, buf); console.log('écrit :', OUT, `(${nFig} figures, ${nTab} tableaux)`); });
