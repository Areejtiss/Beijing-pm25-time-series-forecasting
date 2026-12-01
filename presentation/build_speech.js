// Speech de soutenance : workflow, discours diapo par diapo, questions/réponses, chiffres clés.
// Usage : node build_speech.js <dossier_figures_du_projet> <dossier_presentation> <sortie.docx>   (package npm docx)
const fs = require('fs');
const path = require('path');
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, Table, TableRow, TableCell,
  WidthType, ShadingType, BorderStyle, ImageRun, PageBreak, Footer, Header, PageNumber, LevelFormat,
  TableOfContents,
} = require('docx');

const FIG = process.argv[2];
const PRES = process.argv[3];
const OUT = process.argv[4];
const CONTENT_W = 9638;

// ---------- helpers ----------
function runs(text, base = {}) {
  const out = [];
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
const P = (t) => new Paragraph({ children: runs(t), spacing: { after: 120 }, alignment: AlignmentType.JUSTIFIED });
const H1 = (t, saut = true) => new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: saut, children: [new TextRun(t)] });
const H2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] });
const B = (t) => new Paragraph({ numbering: { reference: 'puces', level: 0 }, children: runs(t), spacing: { after: 60 } });

const ORATEURS = { Arij: '2E5597', Achraf: 'C55A11', Iyed: '2E7D32' };

// Une diapositive : titre, ligne d'infos (orateur, durée, écran), puis le texte à dire
function diapo(num, titre, orateur, duree, ecran, paragraphes) {
  const coul = ORATEURS[orateur];
  const out = [
    new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(`Diapo ${num} — ${titre}`)] }),
    new Paragraph({ keepNext: true, spacing: { after: 100 }, children: [
      new TextRun({ text: 'Orateur : ', size: 19, color: '595959' }), new TextRun({ text: orateur, bold: true, size: 19, color: coul }),
      new TextRun({ text: `   •   Durée : ${duree}   •   À l’écran : ${ecran}`, size: 19, color: '595959' }),
    ] }),
  ];
  paragraphes.forEach((t, i) => out.push(new Paragraph({
    children: runs(t, { size: 23 }), alignment: AlignmentType.LEFT,
    border: { left: { style: BorderStyle.SINGLE, size: 24, color: coul, space: 10 } },
    indent: { left: 300 }, spacing: { after: i === paragraphes.length - 1 ? 220 : 110, line: 300 },
  })));
  return out;
}

let nQ = 0;
function QR(question, reponse, qui) {
  nQ += 1;
  return [
    new Paragraph({ keepNext: true, spacing: { before: 180, after: 50 }, children: [
      new TextRun({ text: `Q${nQ}. `, bold: true, color: 'C55A11' }), new TextRun({ text: question, bold: true, color: '1F3864' }),
      new TextRun({ text: `   (répond : ${qui})`, size: 18, color: ORATEURS[qui] || '808080' }),
    ] }),
    new Paragraph({ spacing: { after: 110 }, alignment: AlignmentType.JUSTIFIED, indent: { left: 360 }, children: runs(reponse) }),
  ];
}

function pngSize(file) { const b = fs.readFileSync(file); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), data: b }; }
function figure(fichier, legende, largeurPx = 640) {
  const { w, h, data } = pngSize(fichier);
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 60 },
      children: [new ImageRun({ type: 'png', data, transformation: { width: largeurPx, height: Math.round(largeurPx * h / w) },
        altText: { title: legende, description: legende, name: path.basename(fichier) } })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [new TextRun({ text: legende, italics: true, size: 18 })] }),
  ];
}
let nTab = 0;
function table(lignes, poids, legende, gauche = false, taille = 19) {
  const total = poids.reduce((a, b) => a + b, 0);
  const widths = poids.map((p) => Math.floor(CONTENT_W * p / total));
  widths[widths.length - 1] += CONTENT_W - widths.reduce((a, b) => a + b, 0);
  const border = { style: BorderStyle.SINGLE, size: 4, color: 'BFBFBF' };
  const borders = { top: border, bottom: border, left: border, right: border };
  const rows = lignes.map((l, i) => new TableRow({
    tableHeader: i === 0, cantSplit: true,
    children: l.map((c, j) => new TableCell({
      width: { size: widths[j], type: WidthType.DXA }, borders,
      shading: i === 0 ? { type: ShadingType.CLEAR, fill: '1F3864', color: 'auto' } : (i % 2 === 0 ? { type: ShadingType.CLEAR, fill: 'F2F5FA', color: 'auto' } : undefined),
      margins: { top: 40, bottom: 40, left: 80, right: 80 },
      children: [new Paragraph({ alignment: (j === 0 || gauche) ? AlignmentType.LEFT : AlignmentType.CENTER,
        children: runs(String(c), { size: taille, ...(i === 0 ? { bold: true, color: 'FFFFFF' } : {}) }) })],
    })),
  }));
  nTab += 1;
  return [
    new Paragraph({ keepNext: true, spacing: { before: 120, after: 60 }, children: [new TextRun({ text: `Tableau ${nTab} — ${legende}`, italics: true, size: 18 })] }),
    new Table({ width: { size: CONTENT_W, type: WidthType.DXA }, columnWidths: widths, rows }),
    new Paragraph({ spacing: { after: 120 }, children: [] }),
  ];
}

// ---------- contenu ----------
const c = [];
c.push(
  new Paragraph({ spacing: { before: 2000, after: 120 }, alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Soutenance — Mini-projet Séries Temporelles (TEK-UP)', size: 22, color: '595959' })] }),
  new Paragraph({ spacing: { before: 500, after: 200 }, alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Speech de présentation', bold: true, size: 52, color: '1F3864' })] }),
  new Paragraph({ spacing: { after: 500 }, alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Prévoir la pollution aux particules fines PM2.5 à Pékin (station Dongsi) : le workflow, le discours diapo par diapo et les questions du jury', size: 26, color: '2E5597' })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 500, after: 80 }, children: [
    new TextRun({ text: 'Arij TISS', bold: true, size: 24, color: ORATEURS.Arij }), new TextRun({ text: '  •  ', size: 24 }),
    new TextRun({ text: 'Achraf GHARBI', bold: true, size: 24, color: ORATEURS.Achraf }), new TextRun({ text: '  •  ', size: 24 }),
    new TextRun({ text: 'Iyed OUERGHI', bold: true, size: 24, color: ORATEURS.Iyed })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 80 }, children: [new TextRun({ text: 'Durée visée : 15 minutes + questions  •  Projet réalisé en R (réplication Python)', size: 20, color: '595959' })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Document de travail interne — à ne pas rendre avec le rapport', size: 20, color: 'C62828', italics: true })] }),
  new Paragraph({ children: [new PageBreak()] }),
  new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun('Sommaire')] }),
  new TableOfContents('Sommaire', { hyperlink: true, headingStyleRange: '1-2' }),
);

// 1. Mode d'emploi
c.push(H1('1. Mode d’emploi'));
c.push(P('Ce document contient le texte complet à dire pendant la soutenance, réparti entre les trois membres de l’équipe. Chaque diapositive indique l’orateur, la durée et ce qu’il faut afficher (les numéros de figures et de tableaux renvoient au rapport). La couleur de la barre à gauche du texte indique qui parle.'));
c.push(...table([
  ['Partie', 'Diapos', 'Orateur', 'Durée'],
  ['Ouverture, problématique, données, exploration', '1 à 4', 'Arij', '≈ 4 min'],
  ['Stationnarité, SARIMA, VAR / Granger / Johansen, GARCH', '5 à 8', 'Achraf', '≈ 5 min'],
  ['Réseaux, résultats, choix du modèle, IA et conclusion', '9 à 12', 'Iyed', '≈ 5 min 45'],
  ['**Total**', '**12**', '', '**≈ 15 min**'],
], [5, 1.4, 1.6, 1.6], 'Répartition proposée (à adapter entre vous)'));
c.push(P('**Conseils pour le jour J.**'));
c.push(B('Ne lisez pas : apprenez la structure et les chiffres, et gardez ce texte comme filet de sécurité. Le texte est écrit pour être dit à voix haute, en phrases courtes.'));
c.push(B('Les mots en **gras** sont ceux sur lesquels insister. Marquez une courte pause après chaque chiffre important.'));
c.push(B('Chaque passage de relais est écrit à la fin d’une diapo (« Je passe la parole à… ») : il rend la présentation fluide.'));
c.push(B('Répétez au moins deux fois en vous chronométrant. Si vous dépassez, raccourcissez les diapos 3, 4 et 9 en priorité.'));
c.push(B('Gardez le rapport (PDF) et le notebook R (notebook_R.html) ouverts pour montrer un résultat si le jury le demande.'));

// 2. Workflow
c.push(H1('2. Le workflow du projet'));
c.push(P('Le projet suit huit étapes, dans l’ordre. Chaque étape est **justifiée par un test ou un diagnostic** : c’est le fil rouge à faire ressortir pendant la présentation. Tout est réalisé en R dans le notebook notebook_R.Rmd ; le notebook Python refait l’étude pour vérifier les résultats.'));
c.push(...figure(path.join(PRES, 'workflow.png'), 'Figure — Le workflow du projet, des données à la conclusion', 640));
c.push(...table([
  ['Étape', 'Ce qu’on a fait (en R)', 'Pourquoi', 'Résultat clé'],
  ['1. Données', 'Téléchargement de l’archive UCI n° 501 dans le code ; station Dongsi ; PM2.5, DEWP, PRES, WSPM', 'Données publiques, horaires, sur 4 ans ; station du centre-ville ; projet reproductible', '35 064 heures ; 2,1 % de PM2.5 manquantes'],
  ['2. Préparation', 'Moyennes journalières ; rejet des jours mesurés moins de 18 h ; interpolation ; découpage chronologique 90 / 10', 'Échelle adaptée à la question ; moyennes fiables ; ne jamais utiliser le futur', '1 461 jours ; 1 314 pour apprendre, 147 pour tester (un hiver)'],
  ['3. Exploration', 'Graphiques, statistiques descriptives, décomposition STL, boxplot glissant (31 jours)', 'Comprendre la série avant de modéliser, et guider les choix', 'Log nécessaire ; saison sur la variance ; tendance −25 % ; 11 jours propres gardés'],
  ['4. Stationnarité', 'Tests ADF et KPSS (tseries), ACF et PACF', 'Les modèles classiques exigent une série stable ; éviter de trop différencier', 'd = 0 ; tendance ajoutée comme variable'],
  ['5. Modèles classiques', 'SARIMA (forecast), VAR et Granger (vars), Johansen (urca), GARCH (rugarch)', 'Référence linéaire ; rôle de la météo ; cointégration à tester ; variance non constante', 'AR(2) ; vent et pression → PM2.5 ; pas de VECM ; α + β = 0,99'],
  ['6. Modèles avancés', 'LSTM et GRU (torch), validation walk-forward, hybride SARIMA + LSTM, Prophet', 'Tester des relations non linéaires et des approches modernes', 'Gain faible ; la difficulté vient de la saison'],
  ['7. Évaluation', '141 origines × 7 jours sur le test ; MSE, RMSE, MAE, MAPE ; Diebold-Mariano', 'Comparer tous les modèles équitablement, sur des données jamais vues', 'Tous battent la prévision naïve ; écarts faibles (110 à 117)'],
  ['8. Conclusion et IA', 'Choix du modèle, interprétation, consultation critique d’un LLM', 'Usage d’alerte ; exigence de la consigne sur l’IA générative', 'VAR(2) recommandé ; limite : la météo future'],
], [1.7, 3.2, 2.9, 2.6], 'Le workflow en détail : quoi, pourquoi, résultat', true, 17));

// 3. Discours
c.push(H1('3. Le discours, diapo par diapo'));

c.push(...diapo(1, 'Titre et message principal', 'Arij', '30 s', 'titre du projet, noms, enseignant', [
  'Bonjour à tous. Nous sommes Arij Tiss, Achraf Gharbi et Iyed Ouerghi, et nous allons vous présenter notre projet sur la **prévision de la pollution aux particules fines PM2.5 à Pékin**.',
  'En une phrase, voici notre conclusion : **tous nos modèles battent nettement une prévision naïve, mais ils se valent entre eux**. Le meilleur compromis est un modèle **VAR**, et ce qui limite vraiment la prévision, c’est la **météo à venir**, qu’aucun modèle ne connaît.',
  'Nous allons vous montrer comment nous sommes arrivés à cette conclusion, étape par étape.',
]));
c.push(...diapo(2, 'Problématique et démarche', 'Arij', '1 min', 'le schéma du workflow', [
  'Les PM2.5 sont des particules de moins de 2,5 micromètres, assez fines pour pénétrer profondément dans les poumons. À Pékin, les épisodes de pollution sont fréquents, surtout en hiver avec le chauffage au charbon.',
  'Notre question : **peut-on prévoir la concentration de 1 à 7 jours à l’avance**, et quel type de modèle offre le meilleur compromis entre précision, interprétabilité et coût, pour anticiper les pics ?',
  'Notre démarche suit le schéma affiché : préparation des données, exploration, tests de stationnarité, modèles classiques, modèles avancés, puis une évaluation commune et une partie sur l’IA générative. Tout est fait **en R**, dans un notebook R Markdown, et répliqué en Python pour vérifier nos résultats.',
  'Notre principe : **chaque choix est justifié par un test ou un diagnostic**.',
]));
c.push(...diapo(3, 'Les données et leur préparation', 'Arij', '1 min 15', 'Figure 1 (la série) et Tableau 2 (valeurs manquantes)', [
  'Les données viennent du dépôt UCI, jeu numéro 501 : des mesures horaires de 12 stations, de mars 2013 à février 2017. Nous avons retenu **Dongsi**, une station du centre-ville, avec la PM2.5 et trois variables météo : le point de rosée, la pression et la vitesse du vent. Le notebook télécharge lui-même l’archive : le projet est reproductible sur n’importe quelle machine.',
  'Trois étapes de préparation. Un : nous agrégeons les 35 064 heures en **moyennes journalières**, puisque notre question porte sur des jours. Deux : une journée mesurée moins de 18 heures sur 24 est rejetée, puis reconstituée par interpolation ; cela ne concerne que 33 jours, soit 2,3 %. Trois : un **découpage chronologique**, jamais aléatoire : 1 314 jours pour apprendre, 147 pour tester.',
  'Un point important pour la suite : le test couvre **uniquement l’hiver 2016-2017**, la saison la plus difficile. La pollution y est en moyenne de 111 microgrammes par mètre cube, contre 83 sur la période d’apprentissage.',
]));
c.push(...diapo(4, 'L’exploration des données', 'Arij', '1 min 15', 'Figures 3 (saison) et 5 (STL), puis 6 (aberrants)', [
  'L’exploration a guidé tous nos choix. D’abord, la distribution est très asymétrique : moyenne 83, médiane 66, maximum 567. Nous passons donc au **logarithme**, qui ramène l’asymétrie de 1,82 à moins 0,45.',
  'Ensuite, la saison : le boxplot mensuel montre que **l’hiver est surtout plus instable**, plus que plus pollué en médiane. Cette observation reviendra avec le GARCH.',
  'La décomposition STL montre une **tendance en baisse d’environ 25 %** jusqu’à fin 2015. C’est compatible avec le plan anti-pollution de 2013, mais nos données ne permettent pas de le prouver.',
  'Enfin, les valeurs aberrantes : un boxplot glissant sur 31 jours signale **11 journées anormalement propres**, des jours de vent du nord. Ce sont des phénomènes réels, donc nous les gardons. Une première méthode en signalait 45 % : nous l’avons écartée, parce que ce résultat n’avait aucun sens.',
  'Je passe la parole à Achraf pour la stationnarité et les modèles classiques.',
]));
c.push(...diapo(5, 'La stationnarité', 'Achraf', '1 min', 'Tableau 3 (tests) et Figure 4 (ACF / PACF)', [
  'Merci Arij. Avant de modéliser, il faut savoir si la série est stationnaire, c’est-à-dire si son comportement reste stable dans le temps.',
  'Nous croisons deux tests aux hypothèses opposées : **ADF**, qui suppose une racine unitaire, et **KPSS**, qui suppose la stationnarité. Pour le log de la PM2.5, ADF rejette la racine unitaire, et KPSS ne rejette pas la stationnarité autour d’une tendance. Conclusion : **d égale zéro**, on ne différencie pas ; la tendance entre dans le modèle comme variable.',
  'L’ACF le confirme : elle s’annule après deux retards, et la série différenciée montre une signature de sur-différenciation. Pour le point de rosée et la pression, les tests hésitent à cause de leur cycle annuel : nous tranchons avec le test de Johansen, un peu plus loin.',
]));
c.push(...diapo(6, 'Le modèle SARIMA', 'Achraf', '1 min 30', 'Figure 7 (identification), Tableau 4, Figure 8 (diagnostic)', [
  'Pour le SARIMA, nous retirons d’abord la tendance et la saison annuelle, puis nous lisons l’ACF et la PACF : la PACF s’arrête après le retard 2, donc un **AR(2)**. La saison annuelle est représentée par **deux paires de termes de Fourier**, car un terme saisonnier de 365 jours serait mal estimé avec seulement 3,6 années.',
  'La fonction auto.arima du package forecast confirme ce choix, et ajoute un petit terme hebdomadaire négligeable. Coefficients : 0,60 pour hier, moins 0,18 pour avant-hier, et une tendance d’environ **moins 9 % par an**.',
  'Le diagnostic des résidus est complet. Ljung-Box : plus d’autocorrélation. Jarque-Bera : résidus non normaux. ARCH-LM : **effet ARCH significatif**. Conséquence concrète : l’intervalle à 95 % ne contient la vraie valeur que **93,1 %** du temps. Et l’effet ARCH justifie le GARCH.',
]));
c.push(...diapo(7, 'VAR, causalité de Granger et Johansen', 'Achraf', '1 min 30', 'Tableau 5 (Granger)', [
  'La pollution dépend de la météo : nous estimons donc un **VAR** sur quatre séries, avec le package vars. Les quatre critères d’information choisissent **deux retards**. Le VAR est stable, et ses résidus ne sont plus autocorrélés.',
  'Les tests de Granger, faits à l’intérieur du VAR, montrent un sens unique : **le vent et la pression aident à prévoir la pollution**, avec une p-value inférieure à 0,001, mais la pollution n’aide pas à prévoir la météo. C’est cohérent physiquement : le vent disperse les particules. Attention, Granger mesure un **gain de prévisibilité**, pas une causalité physique.',
  'Enfin, le test de Johansen, avec le package urca : le **rang est plein**, 221,7 contre une valeur critique de 20, puis 33,6 contre 9,2. Les séries météo sont donc stationnaires : il n’y a pas de relation de long terme à modéliser, et **un VECM ne serait pas justifié**. Nous assumons ce résultat négatif.',
]));
c.push(...diapo(8, 'La volatilité : GARCH', 'Achraf', '1 min', 'Figure 9 (volatilité conditionnelle)', [
  'Le GARCH modélise la volatilité, c’est-à-dire l’instabilité de la série. Nous avons vérifié l’effet ARCH avant de l’estimer, puis comparé trois versions avec le package rugarch. Le **GARCH(1,1) à loi de Student** a le meilleur BIC, ce qui est logique puisque les résidus ont des queues épaisses.',
  'Résultat clé : **alpha plus bêta égale 0,99**. Une période agitée dure des mois. La volatilité culmine chaque hiver, avec un maximum fin décembre 2014. Après le GARCH, il ne reste plus d’effet ARCH. Limite : cette régularité suggère qu’une partie de la volatilité est simplement saisonnière.',
  'Iyed va maintenant vous présenter les modèles avancés et les résultats.',
]));
c.push(...diapo(9, 'Réseaux de neurones, hybride et Prophet', 'Iyed', '1 min 30', 'Tableau 7 (validation croisée) et Figure 10 (courbes de perte)', [
  'Merci Achraf. Les réseaux **LSTM et GRU** sont programmés directement en R, avec le package torch. Le réseau lit 14 jours — pollution, météo, saison — et prévoit les 7 jours suivants d’un coup. Avec seulement 1 300 exemples, nous gardons un **petit réseau** : une couche de 32 neurones, du dropout, un arrêt anticipé, et une graine fixée pour la reproductibilité.',
  'La validation est **walk-forward** : cinq plis de 60 jours, en apprenant toujours sur le passé. L’erreur va de 40 en été à 115 en hiver, et LSTM et GRU sont presque identiques : **c’est la saison qui fait la difficulté, pas l’architecture**.',
  'Nous avons aussi testé un **hybride**, où un LSTM corrige les erreurs du SARIMA : il réduit la variance de l’erreur de 36 % en fin d’été, mais presque rien en hiver. Et **Prophet**, qui décompose la série en tendance, saisons et jours fériés, mais ne regarde pas les derniers jours observés.',
]));
c.push(...diapo(10, 'Les résultats', 'Iyed', '1 min 30', 'Tableau 8 (métriques) et Figure 12 (erreur selon l’horizon)', [
  'Pour comparer équitablement, chaque modèle prévoit 7 jours à partir de **141 jours de départ** sur le test. Le GRU a la plus petite RMSE, 110,2 ; le VAR 113,6 ; le SARIMA 115,6 ; Prophet 116,7 ; et la prévision naïve, « demain égale aujourd’hui », 132,2.',
  'Trois lectures. Un : **tous les modèles battent nettement la prévision naïve**. Deux : **ils sont très proches entre eux**, environ 6 % d’écart. Trois : selon l’horizon, **à un jour le VAR est le meilleur**, à 90,6, et après trois jours toutes les erreurs plafonnent.',
  'Le test de Diebold-Mariano confirme que tous battent la prévision naïve. Mais il juge significatifs des écarts d’un microgramme, parce que les modèles se trompent les mêmes jours : **significatif ne veut pas dire important**.',
]));
c.push(...diapo(11, 'Le choix du modèle et l’interprétation', 'Iyed', '1 min 15', 'Tableau 10 (choix du modèle) et Tableau 11 (erreur par horizon)', [
  'Nous recommandons le **VAR(2)**. Le GRU n’est que 3 % meilleur, alors que le VAR est le plus précis à un jour, l’horizon utile pour une alerte. Il est explicable — on voit le rôle du vent et de la pression —, il fournit des intervalles, et il se calcule en moins d’une seconde.',
  'Pourquoi les modèles se valent-ils ? Parce que **la limite vient de l’information, pas de la méthode** : ce qui fait bouger la pollution, c’est la météo à venir, et aucun modèle ne la connaît.',
  'Pour un système d’alerte, nous conseillons donc de prévoir à **1 ou 2 jours**, d’annoncer un **risque de dépassement** plutôt qu’une valeur précise, et d’ajouter les **prévisions météo** comme entrées.',
]));
c.push(...diapo(12, 'IA générative, limites et conclusion', 'Iyed', '1 min 30', 'Tableau 12 (grille LLM), puis le résumé', [
  'Dernière partie : l’IA générative. Nous avons soumis trois questions à un LLM, Claude, sans lui donner aucun contexte sur le projet. Sans connaître nos résultats, **il a retrouvé presque toute notre stratégie** : log, pas de différenciation, pas de VECM, GARCH à loi de Student. Ses défauts sont plus subtils : **des chiffres approximatifs, des faits affirmés sans source, des causes présentées comme acquises**.',
  'Nous déclarons aussi que le projet a été réalisé avec l’aide importante d’un assistant IA. La leçon principale : ses erreurs les plus graves, dans le code, ne faisaient pas planter le programme. **Seule la vérification des résultats les a révélées.**',
  'Nos limites : un seul hiver de test, une seule station, des moyennes journalières, et pas de météo prévue en entrée.',
  'Pour conclure : la PM2.5 à Dongsi est stationnaire autour d’une tendance, avec une mémoire de deux à trois jours et une volatilité très hivernale. Tous les modèles battent la prévision naïve, **le VAR(2) est le meilleur compromis**, et la prochaine étape serait d’intégrer les prévisions météorologiques. Merci pour votre attention, nous sommes prêts pour vos questions.',
]));

// 4. Questions / réponses
c.push(H1('4. Questions du jury et réponses'));
c.push(P('Chaque réponse est formulée pour être dite à l’oral. La personne indiquée répond en priorité (celle qui a présenté la partie concernée) ; les autres complètent si besoin. Règle d’or : **répondre d’abord en une phrase, puis citer un chiffre du projet**.'));

c.push(H2('A. Les choix de départ et les données'));
c.push(...QR('Pourquoi avoir choisi R comme langage principal ?',
  'Parce que R dispose des packages de référence en économétrie des séries temporelles : forecast pour les ARIMA, vars pour le VAR, urca pour Johansen, rugarch pour le GARCH. Avec R Markdown, le code, les résultats et le texte sont dans un seul document reproductible. Python sert de réplication, comme le demande la consigne pour le socle classique.', 'Arij'));
c.push(...QR('Pourquoi la station Dongsi et des données journalières ?',
  'Dongsi est une station du centre-ville, représentative de l’exposition de la population, avec peu de manquants. Les données journalières correspondent à notre question, qui porte sur des prévisions à plusieurs jours, et à l’échelle des normes sanitaires. Le prix à payer est la perte des pics d’une heure, que nous citons dans nos limites.', 'Arij'));
c.push(...QR('Comment avez-vous traité les valeurs manquantes ?',
  'Une moyenne journalière calculée sur moins de 18 heures sur 24 est rejetée, puis reconstituée par interpolation linéaire entre les jours voisins. Cela ne concerne que 33 jours, soit 2,3 %, tous isolés : l’effet est négligeable.', 'Arij'));
c.push(...QR('Votre test ne contient que l’hiver. Est-ce un problème ?',
  'C’est une limite, et nous la signalons. Nos erreurs décrivent la performance en hiver, la saison la plus difficile : en validation croisée, l’erreur est presque trois fois plus faible en été. Le classement des modèles pourrait changer sur une autre période.', 'Arij'));
c.push(...QR('Pourquoi avoir gardé les valeurs aberrantes ?',
  'Parce que ce sont des phénomènes réels : les 11 jours signalés sont des journées très propres, après un vent du nord. Les supprimer effacerait justement l’effet du vent que le VAR doit capter.', 'Arij'));

c.push(H2('B. Stationnarité et modèles classiques'));
c.push(...QR('Pourquoi ne pas avoir différencié la série ?',
  'Parce que les deux tests sont d’accord : ADF rejette la racine unitaire, KPSS ne rejette pas la stationnarité autour d’une tendance. L’ACF s’annule après deux retards, et la série différenciée montre une sur-différenciation. Donc d égale zéro, avec une tendance déterministe.', 'Achraf'));
c.push(...QR('Pourquoi des termes de Fourier plutôt qu’une saison de 365 jours dans le SARIMA ?',
  'Avec seulement 3,6 années, un terme saisonnier de 365 jours serait mal estimé et très lourd à calculer. Deux paires de Fourier dessinent une saison lisse avec seulement quatre paramètres.', 'Achraf'));
c.push(...QR('Les résidus du SARIMA sont-ils satisfaisants ?',
  'En partie : ils ne sont plus autocorrélés, donc la dynamique est captée. Mais ils ne sont pas normaux et leur variance change, avec un effet ARCH significatif. D’où une couverture de 93,1 % au lieu de 95 %, et le recours au GARCH.', 'Achraf'));
c.push(...QR('Pourquoi avoir fait le test de Granger dans le VAR, et pas avec la fonction grangertest ?',
  'Le test bivarié ignore la saison commune aux séries : toutes les p-values tombaient à zéro, dans tous les sens, ce qui était absurde. Dans le VAR, avec la saison en variable exogène, le test de Wald donne des résultats cohérents, identiques à ceux de Python.', 'Achraf'));
c.push(...QR('La pollution semble prévoir la pression, avec p égale 0,016. Comment l’expliquez-vous ?',
  'Il n’y a aucun mécanisme physique plausible. Nous avons fait 12 tests : avec la correction de Bonferroni, le seuil devient 0,004, et ce résultat n’est plus significatif. C’est probablement un faux positif.', 'Achraf'));
c.push(...QR('Pourquoi n’y a-t-il pas de VECM ?',
  'Parce que le test de Johansen donne un rang plein : les séries météo sont stationnaires, il n’existe pas de relation de long terme entre séries qui dérivent. La consigne demande d’estimer un VECM s’il est justifié ; ici il ne l’est pas, et l’estimer aurait été une faute de méthode.', 'Achraf'));
c.push(...QR('Que signifie alpha plus bêta égale 0,99 ?',
  'Que la volatilité est très persistante : une période agitée dure plusieurs mois. Une valeur aussi proche de 1 suggère aussi qu’une partie de cette volatilité est une saison régulière de la variance ; un GARCH avec une variance saisonnière permettrait de le vérifier.', 'Achraf'));

c.push(H2('C. Réseaux de neurones et évaluation'));
c.push(...QR('Comment avez-vous programmé les réseaux de neurones en R ?',
  'Avec le package torch, qui utilise la même bibliothèque de calcul que PyTorch, sans passer par Python. Même architecture pour le LSTM et le GRU : une couche de 32 neurones, dropout de 0,2, optimiseur Adam, arrêt anticipé, graine fixée à 42.', 'Iyed'));
c.push(...QR('Comment savez-vous que le réseau n’apprend pas par cœur ?',
  'Les courbes d’erreur d’apprentissage et de validation descendent ensemble, sans s’écarter, et l’arrêt anticipé garde la meilleure version. La validation walk-forward, toujours sur des données futures, le confirme.', 'Iyed'));
c.push(...QR('Pourquoi ne pas choisir le GRU, qui a la plus petite erreur ?',
  'Son gain n’est que de 3 % : 110,2 contre 113,6. Le VAR est meilleur à un jour, 90,6 contre 91,4, il est interprétable, donne des intervalles et ne dépend pas du hasard de l’initialisation. Le choix dépend de l’usage, pas d’un seul chiffre.', 'Iyed'));
c.push(...QR('Une MAPE de 75 %, n’est-ce pas très mauvais ?',
  'L’erreur est élevée, et nous le disons. Elle s’explique par un test uniquement hivernal et par l’absence de météo future. La MAPE est aussi gonflée par les journées très propres, où une petite erreur fait un gros pourcentage. L’essentiel : tous les modèles font beaucoup mieux que la prévision naïve, dont la MAPE est de 171 %.', 'Iyed'));
c.push(...QR('Que montre exactement le test de Diebold-Mariano ?',
  'Que tous les modèles sont réellement meilleurs que la prévision naïve. Il juge aussi significatives des différences minuscules, parce que les modèles se trompent les mêmes jours. Nous l’avons calculé avec une variance de Newey-West et la correction de Harvey, car nos prévisions se chevauchent.', 'Iyed'));
c.push(...QR('Pourquoi l’erreur ne progresse-t-elle plus après trois jours ?',
  'Parce que la mémoire de la série est de deux à trois jours. Au-delà, les modèles n’ont plus d’information et reviennent vers le niveau moyen de la saison. Pour aller plus loin, il faudrait connaître la météo future.', 'Iyed'));
c.push(...QR('L’hybride est-il un échec ?',
  'Non, c’est un résultat instructif. Il réduit la variance de l’erreur du SARIMA de 36 % en fin d’été, mais presque rien en hiver : la correction apprise sur une saison ne se transfère pas à l’autre.', 'Iyed'));

c.push(H2('D. Reproductibilité, IA et ouverture'));
c.push(...QR('Vos résultats sont-ils reproductibles ?',
  'Oui : les données sont téléchargées par le code, les graines du hasard sont fixées à 42 en R et dans torch, et les versions des packages sont notées. Le notebook R s’exécute de bout en bout en une quinzaine de minutes, et nous l’avons aussi fait tourner dans Jupyter avec un noyau R.', 'Iyed'));
c.push(...QR('R et Python donnent-ils les mêmes résultats ?',
  'Oui pour le socle : VAR identique à 113,6, SARIMA à 115,6 contre 115,7. La recherche automatique choisit un terme hebdomadaire légèrement différent selon le logiciel, sans effet sur les conclusions. Les réseaux diffèrent d’environ un microgramme, car ils démarrent d’un hasard différent.', 'Achraf'));
c.push(...QR('Comment avez-vous utilisé l’IA dans ce projet ?',
  'Nous le déclarons dans le rapport : un assistant IA a aidé de façon importante pour le code et la rédaction. Il a fallu détecter plusieurs erreurs qui ne faisaient pas planter le code, par exemple une méthode qui déclarait 45 % des jours aberrants. La leçon : l’IA fait gagner du temps, mais tout doit être vérifié sur les résultats.', 'Iyed'));
c.push(...QR('Qu’avez-vous appris en comparant votre analyse à celle du LLM ?',
  'Qu’il est très bon comme liste de contrôle : sans nos résultats, il a proposé presque la même démarche. Mais il affirme avec assurance des choses non vérifiées, par exemple un gain de « 13 à 17 % » alors que c’est 11,7 à 16,6 %. Notre règle : toute affirmation doit pouvoir être rattachée à un résultat du notebook.', 'Iyed'));
c.push(...QR('Le vent cause-t-il la pollution ?',
  'Au sens de Granger, le vent aide à prévoir la pollution, et c’est cohérent avec la physique, puisqu’il disperse les particules. Mais un test statistique de prévision ne prouve pas une cause physique.', 'Achraf'));
c.push(...QR('La baisse de la pollution est-elle due au plan de 2013 ?',
  'Elle est compatible avec ce plan, mais une seule série ne permet pas de séparer l’effet de la politique de celui de la météo, qui varie d’une année à l’autre.', 'Arij'));
c.push(...QR('Comment amélioreriez-vous le projet ?',
  'D’abord en ajoutant les prévisions météo comme entrées, comme dans les vrais systèmes d’alerte. Ensuite : plusieurs stations, les données horaires, un test sur plusieurs hivers, et des indicateurs adaptés aux alertes, comme le taux de détection des dépassements de seuil.', 'Iyed'));

// 5. Fiche chiffres clés
c.push(H1('5. Fiche des chiffres clés'));
c.push(...table([
  ['Élément', 'Valeur', 'Phrase à dire'],
  ['Données', '1 461 jours (2013-2017)', '1 314 pour apprendre, 147 pour tester, un hiver'],
  ['Pollution', 'moyenne 83, max 567 µg/m³', 'Très asymétrique : on passe au log'],
  ['Tendance', '−25 % jusqu’à fin 2015', 'Compatible avec le plan de 2013, non prouvé'],
  ['Stationnarité', 'd = 0', 'ADF et KPSS d’accord : pas de différenciation'],
  ['SARIMA', 'AR(2), tendance −9 % par an', 'Un épisode dure deux à trois jours'],
  ['Intervalles', 'couverture 93,1 %', 'Un peu trop étroits : résidus non normaux'],
  ['VAR', 'ordre 2', 'Choisi par les quatre critères'],
  ['Granger', 'vent, pression : p < 0,001', 'La météo aide à prévoir la pollution'],
  ['Johansen', '221,7 > 20,0 ; 33,6 > 9,2', 'Rang plein : pas de VECM'],
  ['GARCH', 'α + β = 0,99', 'L’instabilité de l’hiver dure des mois'],
  ['Réseaux (CV)', '40 en été, 115 en hiver', 'La saison compte plus que l’architecture'],
  ['Hybride', '−36 % de variance (été)', 'Presque aucun gain en hiver'],
  ['RMSE (test)', 'GRU 110,2 ; VAR 113,6 ; naïve 132,2', 'Tous battent la naïve, écarts faibles'],
  ['À 1 jour', 'VAR 90,6 (naïve 94,3)', 'Le VAR est le meilleur pour l’alerte'],
  ['Choix', 'VAR(2)', 'Précis, explicable, rapide, avec intervalles'],
], [2, 3.2, 4.4], 'Les chiffres à connaître par cœur', true));

// ---------- document ----------
const doc = new Document({
  creator: 'Arij Tiss, Achraf Gharbi, Iyed Ouerghi',
  title: 'Speech de présentation — prévision de la PM2.5 à Pékin',
  styles: {
    default: { document: { run: { font: 'Calibri', size: 22 } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: 'Calibri', size: 34, bold: true, color: '1F3864' },
        paragraph: { spacing: { before: 240, after: 200 }, keepNext: true, outlineLevel: 0,
          border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: '1F3864', space: 4 } } } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: 'Calibri', size: 27, bold: true, color: '2E5597' },
        paragraph: { spacing: { before: 280, after: 80 }, keepNext: true, outlineLevel: 1 } },
      { id: 'TOC1', name: 'toc 1', basedOn: 'Normal', next: 'Normal',
        run: { font: 'Calibri', size: 22, bold: true }, paragraph: { spacing: { before: 120, after: 40 } } },
      { id: 'TOC2', name: 'toc 2', basedOn: 'Normal', next: 'Normal',
        run: { font: 'Calibri', size: 20 }, paragraph: { spacing: { before: 0, after: 20 }, indent: { left: 300 } } },
    ],
  },
  numbering: { config: [
    { reference: 'puces', levels: [
      { level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } },
    ] },
  ] },
  features: { updateFields: true },
  sections: [{
    properties: { titlePage: true, page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } },
    headers: {
      default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT,
        border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: 'BFBFBF', space: 4 } },
        children: [new TextRun({ text: 'Speech de soutenance — Prévision de la PM2.5 à Pékin', size: 16, color: '808080' })] })] }),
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
Packer.toBuffer(doc).then((buf) => { fs.writeFileSync(OUT, buf); console.log('écrit :', OUT, `(${nTab} tableaux, ${nQ} questions)`); });
