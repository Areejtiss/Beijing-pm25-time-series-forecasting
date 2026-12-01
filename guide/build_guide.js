// Guide de révision : le projet expliqué simplement + questions/réponses pour la soutenance.
// Usage : node build_guide.js <dossier_projet> <sortie.docx>   (nécessite le package npm docx)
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
const B = (t, level = 0) => new Paragraph({ numbering: { reference: 'puces', level }, children: runs(t), spacing: { after: 60 } });
const N = (t, liste = 1) => new Paragraph({ numbering: { reference: 'num', level: 0, instance: liste }, children: runs(t), spacing: { after: 60 } });

// Encadré coloré : « En clair », « Exemple », « À retenir »
const COUL = { clair: ['EAF1FB', '2E5597'], exemple: ['FFF4E5', 'C55A11'], retenir: ['E8F5E9', '2E7D32'], piege: ['FDECEA', 'C62828'] };
function boite(type, titre, lignes) {
  const [fond, bord] = COUL[type];
  const props = (dernier) => ({
    shading: { type: ShadingType.CLEAR, fill: fond, color: 'auto' },
    border: { left: { style: BorderStyle.SINGLE, size: 24, color: bord, space: 8 } },
    indent: { left: 200, right: 200 },
    spacing: { after: dernier ? 200 : 0, before: 0, line: 276 },
  });
  const out = [new Paragraph({ ...props(false), spacing: { before: 120, after: 0 }, keepNext: true,
    children: [new TextRun({ text: titre, bold: true, color: bord })] })];
  lignes.forEach((l, i) => out.push(new Paragraph({ ...props(i === lignes.length - 1), keepNext: i < lignes.length - 1, children: runs(l) })));
  return out;
}
const clair = (...l) => boite('clair', 'En clair', l);
const exemple = (...l) => boite('exemple', 'Exemple', l);
const retenir = (...l) => boite('retenir', 'À retenir', l);
const piege = (...l) => boite('piege', 'Piège à éviter', l);

// Question / réponse
let nQ = 0;
function QR(question, reponse, insiste) {
  nQ += 1;
  const out = [
    new Paragraph({ keepNext: true, spacing: { before: 200, after: 60 },
      children: [new TextRun({ text: `Q${nQ}. `, bold: true, color: 'C55A11' }), new TextRun({ text: question, bold: true, color: '1F3864' })] }),
    new Paragraph({ spacing: { after: insiste ? 40 : 120 }, alignment: AlignmentType.JUSTIFIED, indent: { left: 360 },
      children: [new TextRun({ text: 'Réponse : ', bold: true }), ...runs(reponse)] }),
  ];
  if (insiste) out.push(new Paragraph({ spacing: { after: 120 }, alignment: AlignmentType.JUSTIFIED, indent: { left: 360 },
    children: [new TextRun({ text: 'Si le jury insiste : ', bold: true, italics: true, color: '595959' }), ...runs(insiste, { color: '404040' })] }));
  return out;
}

function pngSize(file) { const b = fs.readFileSync(file); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), data: b }; }
let nFig = 0;
function figure(nom, legende, largeurPx = 600) {
  const { w, h, data } = pngSize(path.join(FIG, nom));
  nFig += 1;
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 60 },
      children: [new ImageRun({ type: 'png', data, transformation: { width: largeurPx, height: Math.round(largeurPx * h / w) },
        altText: { title: legende, description: legende, name: nom } })] }),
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
    tableHeader: i === 0, cantSplit: true,
    children: l.map((c, j) => new TableCell({
      width: { size: widths[j], type: WidthType.DXA }, borders,
      shading: i === 0 ? { type: ShadingType.CLEAR, fill: '1F3864', color: 'auto' } : (i % 2 === 0 ? { type: ShadingType.CLEAR, fill: 'F2F5FA', color: 'auto' } : undefined),
      margins: { top: 40, bottom: 40, left: 80, right: 80 },
      children: [new Paragraph({ alignment: (j === 0 || gauche) ? AlignmentType.LEFT : AlignmentType.CENTER,
        children: runs(String(c), { size: 19, ...(i === 0 ? { bold: true, color: 'FFFFFF' } : {}) }) })],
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

// Page de titre
c.push(
  new Paragraph({ spacing: { before: 2000, after: 120 }, alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Guide de révision — Mini-projet Séries Temporelles', size: 22, color: '595959' })] }),
  new Paragraph({ spacing: { before: 500, after: 200 }, alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Comprendre tout le projet, simplement', bold: true, size: 48, color: '1F3864' })] }),
  new Paragraph({ spacing: { after: 500 }, alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'La prévision de la pollution PM2.5 à Pékin expliquée pas à pas, puis les questions probables du jury avec leurs réponses', size: 26, color: '2E5597' })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 600, after: 80 }, children: [new TextRun({ text: 'Arij TISS  •  Achraf GHARBI  •  Iyed OUERGHI', bold: true, size: 24, color: '1F3864' })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Document de travail interne — à ne pas rendre avec le rapport', size: 20, color: 'C62828', italics: true })] }),
  new Paragraph({ children: [new PageBreak()] }),
  new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun('Sommaire')] }),
  new TableOfContents('Sommaire', { hyperlink: true, headingStyleRange: '1-2' }),
);

// ===================== PARTIE 1 =====================
c.push(H1('Comment utiliser ce guide'));
c.push(P('Ce guide reprend **tout le projet depuis zéro**, sans supposer de connaissances en statistiques. Chaque étape suit le même schéma : ce qu’on a fait, pourquoi on l’a fait, ce qu’on a trouvé. Des encadrés de couleur aident à repérer l’essentiel :'));
c.push(...clair('Traduit une idée technique en langage de tous les jours.'));
c.push(...exemple('Donne un exemple concret ou une comparaison.'));
c.push(...retenir('Résume ce qu’il faut savoir dire à l’oral.'));
c.push(...piege('Signale une erreur classique que le jury peut tester.'));
c.push(P('La **partie 1** explique le projet étape par étape. La **partie 2** propose les questions probables du jury, avec une réponse courte et une réponse plus détaillée si le jury insiste. La **partie 3** donne la fiche des chiffres à retenir et le plan de l’oral. Conseil : lisez la partie 1 une fois en entier, puis entraînez-vous à deux sur la partie 2 (l’un pose les questions, l’autre répond sans regarder).'));

c.push(H1('Partie 1 — Le projet expliqué pas à pas', false));
c.push(H2('1. Le sujet en 30 secondes'));
c.push(P('À Pékin, l’air est souvent très pollué par des **particules fines**, appelées **PM2.5**. Ce sont des poussières de moins de 2,5 millièmes de millimètre, trente fois plus fines qu’un cheveu. Elles entrent profondément dans les poumons et sont dangereuses pour la santé.'));
c.push(P('**Notre question :** peut-on **prévoir la pollution des 1 à 7 prochains jours** ? Et quelle méthode est la meilleure pour cela ? Si on sait qu’un pic arrive, les autorités peuvent prévenir la population (rester à l’intérieur, limiter la circulation, etc.).'));
c.push(...retenir('Sujet : prévoir la pollution aux particules fines PM2.5 à Pékin, de 1 à 7 jours à l’avance, et comparer plusieurs méthodes pour choisir la meilleure.'));

c.push(H2('2. Le vocabulaire de base'));
c.push(P('Quelques mots reviennent partout. Il faut les maîtriser avant tout le reste.'));
c.push(B('**Série temporelle** : une suite de mesures rangées dans l’ordre du temps. Ici, une valeur de pollution par jour pendant 4 ans.'));
c.push(B('**Prévision** : deviner les valeurs futures à partir des valeurs passées.'));
c.push(B('**Modèle** : une « recette » mathématique qui transforme le passé en prévision. On en a testé plusieurs.'));
c.push(B('**Apprentissage (train) / test** : on donne au modèle une partie des données pour apprendre, et on garde la fin, qu’il n’a jamais vue, pour vérifier s’il prévoit bien.'));
c.push(B('**Erreur de prévision** : l’écart entre ce que le modèle a prévu et ce qui s’est vraiment passé. Plus elle est petite, meilleur est le modèle.'));
c.push(B('**µg/m³** (microgrammes par mètre cube) : l’unité de la pollution. Pour repère, l’OMS recommande de ne pas dépasser 15 µg/m³ en moyenne sur une journée ; à Pékin, la moyenne est de 83.'));
c.push(...exemple('C’est comme réviser un examen : on s’entraîne sur les annales (le train), puis on passe le vrai examen sur des sujets jamais vus (le test). Si on avait vu les sujets à l’avance, la note ne voudrait rien dire.'));

c.push(H2('3. Les données'));
c.push(P('**D’où elles viennent.** Du site **UCI Machine Learning Repository**, une bibliothèque gratuite de données pour la recherche (jeu n° 501, « Beijing Multi-Site Air Quality »). Les mesures de pollution viennent du centre de surveillance de l’environnement de Pékin, et la météo de la station météorologique la plus proche.'));
c.push(P('**Ce qu’elles contiennent.** 12 stations de mesure à Pékin, une mesure **toutes les heures** du 1er mars 2013 au 28 février 2017, soit **35 064 heures**. Nous avons choisi la station **Dongsi**, en plein centre-ville. Nous utilisons quatre variables :'));
c.push(...table([
  ['Variable', 'Ce que c’est', 'Rôle dans le projet'],
  ['PM2.5', 'Concentration en particules fines (µg/m³)', 'Ce qu’on veut prévoir (la « cible »)'],
  ['DEWP', 'Point de rosée : indique l’humidité de l’air (°C)', 'Variable météo explicative'],
  ['PRES', 'Pression de l’air (hPa)', 'Variable météo explicative'],
  ['WSPM', 'Vitesse du vent (m/s)', 'Variable météo explicative'],
], [1.4, 4, 3.4], 'Les quatre variables utilisées', true));
c.push(P('Le code télécharge lui-même les données depuis Internet (et en garde une copie). N’importe qui peut donc relancer le projet sur un autre ordinateur et retrouver les mêmes résultats.'));

c.push(H2('4. La préparation des données'));
c.push(P('**Étape 1 — Passer de l’heure au jour.** Prévoir heure par heure serait trop fin pour notre question. On calcule donc la **moyenne de chaque journée**. On obtient **1 461 jours**.'));
c.push(P('**Étape 2 — Gérer les trous.** Certains capteurs tombent en panne : 750 heures de PM2.5 manquent (2,1 %). Règle de qualité : si une journée a **moins de 18 heures mesurées sur 24**, sa moyenne n’est pas fiable, on la supprime. Cela concerne **33 jours** (2,3 %). On les remplace par une valeur calculée à partir des jours voisins : c’est l’**interpolation**.'));
c.push(...exemple('Si lundi vaut 60 et mercredi vaut 80, et que mardi manque, l’interpolation linéaire met 70 pour mardi : la valeur « au milieu » de ses voisins.'));
c.push(P('**Étape 3 — Couper en deux, dans l’ordre du temps.** Les **1 314 premiers jours** (du 1er mars 2013 au 4 octobre 2016) servent à apprendre. Les **147 derniers jours** (du 5 octobre 2016 au 28 février 2017) servent à tester. On ne mélange jamais les jours : en vrai, on ne connaît jamais le futur.'));
c.push(...piege('Le test couvre **uniquement l’hiver**, la saison la plus polluée et la plus instable. La pollution moyenne y est de 111 µg/m³, contre 83 sur la période d’apprentissage. Nos erreurs décrivent donc la performance **en hiver**, pas sur toute l’année. Il faut le dire spontanément au jury.'));

c.push(H2('5. L’exploration : regarder les données avant de modéliser'));
c.push(...figure('01_pm25_serie.png', 'La pollution jour par jour (en bleu) et sa moyenne sur 30 jours (en rouge)'));
c.push(P('**Des valeurs très déséquilibrées.** La moyenne vaut 83 µg/m³, mais la moitié des jours sont sous 66, et le maximum atteint 567. Quelques journées énormes tirent tout vers le haut. En statistique, on dit que la distribution est **asymétrique** (coefficient d’asymétrie, ou « skewness », de 1,82 ; il vaut 0 pour une distribution bien équilibrée).'));
c.push(P('**La solution : le logarithme.** On remplace chaque valeur par son logarithme. Cela écrase les pics et rend la série beaucoup plus régulière : l’asymétrie passe de 1,82 à −0,45.'));
c.push(...clair('Le logarithme transforme les multiplications en additions. Passer de 10 à 20 et passer de 100 à 200, c’est dans les deux cas « doubler ». En logarithme, ces deux hausses deviennent des pas de même taille. Le modèle raisonne alors en pourcentages plutôt qu’en valeurs brutes, ce qui est plus naturel pour la pollution.'));
c.push(P('**L’hiver est surtout instable.** En moyenne, l’hiver (novembre à février, 96 µg/m³) est plus pollué que l’été (juin à août, 71 µg/m³). Mais la grande différence est ailleurs : en hiver, on alterne des journées extrêmement polluées (chauffage au charbon, air bloqué près du sol) et des journées très propres (après un vent du nord). La saison joue davantage sur la **variabilité** que sur le niveau moyen.'));
c.push(P('**Une tendance à la baisse.** Une technique de décomposition (STL) sépare la série en trois morceaux : tendance de fond, saison, et reste. La tendance baisse d’environ **25 %** entre 2013 et novembre 2015, puis remonte légèrement en 2016. C’est compatible avec le plan national anti-pollution lancé par la Chine en 2013, mais nos données seules ne permettent pas de le prouver.'));
c.push(P('**Des journées bizarres.** On a cherché les valeurs aberrantes en comparant chaque jour aux 31 jours qui l’entourent (méthode du « boxplot glissant »). On en trouve **11** : ce sont toutes des journées **anormalement propres** (de 3,8 à 20 µg/m³) au milieu de périodes polluées. Ce sont des jours de grand vent du nord, donc des phénomènes réels, pas des erreurs de capteur. **On les garde.**'));
c.push(...piege('Une première méthode (basée sur une décomposition STL « robuste ») déclarait 45 % des jours aberrants, ce qui est absurde. On l’a détectée en regardant le résultat d’un œil critique, puis remplacée. C’est un bon exemple à raconter au jury : vérifier que les résultats ont du sens.'));
c.push(P('**Des variables liées entre elles.** L’humidité et la pression sont fortement liées (corrélation de −0,79 : quand l’une monte, l’autre descend). Le vent est lié à la pollution (−0,41 : plus il y a de vent, moins il y a de pollution).'));
c.push(...retenir('Log pour calmer les pics ; hiver = instabilité ; tendance −25 % ; 11 journées propres gardées car réelles ; le vent fait baisser la pollution.'));

c.push(H2('6. La stationnarité : la série est-elle stable ?'));
c.push(P('**L’idée.** Une série est **stationnaire** si son comportement reste le même dans le temps : elle oscille autour d’un même niveau, avec des variations de même ampleur. Les modèles classiques ont besoin de cette stabilité. Si la série dérive (comme le prix d’une maison qui monte année après année), on la **différencie** : on remplace chaque valeur par sa variation par rapport à la veille.'));
c.push(...exemple('Une personne qui fait les cent pas dans un couloir est « stationnaire » : elle reste dans le même périmètre. Une personne qui marche vers une destination ne l’est pas : sa position dérive. Pour étudier la deuxième, on regarde la longueur de ses pas plutôt que sa position.'));
c.push(P('**Les tests.** On utilise deux tests aux conclusions opposées, comme deux témoins :'));
c.push(B('**ADF** part de l’idée que la série dérive, et cherche à prouver le contraire.'));
c.push(B('**KPSS** part de l’idée que la série est stable, et cherche à prouver le contraire.'));
c.push(P('Si les deux témoins sont d’accord, la conclusion est solide. Pour lire un test, on regarde la **p-value** : si elle est sous 0,05, on rejette l’idée de départ du test.'));
c.push(...clair('La p-value mesure à quel point le résultat observé serait surprenant si l’idée de départ était vraie. Sous 0,05 (5 %), c’est trop surprenant pour être un hasard : on rejette l’idée de départ.'));
c.push(P('**Le résultat.** Pour la pollution (en log), ADF rejette la dérive (p < 0,01) et KPSS accepte la stabilité autour d’une tendance (p > 0,10). Conclusion : la série est **stationnaire autour d’une tendance**. **Il ne faut pas différencier : d = 0.** La tendance est simplement ajoutée au modèle comme une variable.'));
c.push(P('Pour l’humidité et la pression, les tests hésitent. C’est parce qu’elles ont un cycle annuel très fort (chaud et humide l’été, froid et sec l’hiver), que les tests confondent avec une dérive. La question sera tranchée par le test de Johansen (section 9).'));
c.push(...piege('Différencier « par réflexe » serait une erreur. On l’a vérifié : la série différenciée montre une structure artificielle (pic négatif au retard 2, autocorrélations partielles qui s’éteignent lentement). C’est la signature d’une **sur-différenciation**.'));

c.push(H2('7. La mémoire de la série : ACF et PACF'));
c.push(P('**L’idée.** On mesure à quel point la pollution d’aujourd’hui ressemble à celle d’hier, d’avant-hier, etc. C’est l’**autocorrélation** (ACF). La **PACF** (autocorrélation partielle) mesure le lien direct avec un jour donné, en retirant l’effet des jours intermédiaires.'));
c.push(P('**Le résultat.** Lien fort avec hier (0,55), plus faible avec avant-hier (0,18), puis presque rien. La PACF montre un pic à 1 jour, un pic négatif à 2 jours, puis plus rien.'));
c.push(...clair('Un épisode de pollution dure **2 à 3 jours**. Si aujourd’hui est pollué, demain le sera probablement aussi ; mais au bout de 3 jours, la situation a changé (le vent s’est levé). D’où le modèle **AR(2)** : « la pollution d’aujourd’hui dépend des 2 jours précédents ».'));

c.push(H2('8. Le premier modèle : SARIMA'));
c.push(P('**La recette.** On combine trois ingrédients :'));
c.push(N('**L’AR(2)** : la mémoire de 2 jours vue sur l’ACF/PACF.'));
c.push(N('**La tendance** : la baisse de long terme.'));
c.push(N('**La saison annuelle** : représentée par des courbes en forme de vague (sinus et cosinus), appelées **termes de Fourier**. Deux paires suffisent à dessiner une saison lisse.'));
c.push(P('Le nom vient de ses composantes : AR (mémoire des valeurs passées), I (différenciation, ici inutile), MA (mémoire des erreurs passées), S (saison).'));
c.push(P('**Vérification automatique.** La fonction auto.arima de R teste de nombreuses combinaisons et garde la meilleure selon un critère (l’AIC, qui récompense la précision et pénalise la complexité). Elle trouve **la même chose**, plus un petit effet de la semaine, négligeable (le critère ne gagne même pas une unité). Les deux approches sont d’accord.'));
c.push(P('**Les coefficients.** Mémoire d’hier : 0,60 ; mémoire d’avant-hier : −0,18 ; tendance : −0,096 par an en log, soit environ −9 % de pollution par an (p = 0,005, donc significatif).'));
c.push(P('**Le contrôle qualité (diagnostic des résidus).** Les **résidus** sont les erreurs du modèle sur les données d’apprentissage. Un bon modèle laisse des erreurs « sans structure ». On vérifie trois choses :'));
c.push(...table([
  ['Contrôle', 'Test utilisé', 'Résultat', 'Ce que ça veut dire'],
  ['Les erreurs ont-elles encore de la mémoire ?', 'Ljung-Box', 'Non (p = 0,26 à 0,61) ✔', 'Le modèle a capté toute la dynamique'],
  ['Les erreurs suivent-elles une courbe en cloche ?', 'Jarque-Bera', 'Non (p < 0,001)', 'Fourchettes de prévision un peu trop étroites'],
  ['La taille des erreurs est-elle constante ?', 'ARCH-LM', 'Non (p = 0,009)', 'Des périodes calmes et agitées : il faut un GARCH'],
], [3.2, 1.6, 2.2, 3.4], 'Les trois contrôles du modèle SARIMA', true));
c.push(...clair('Quand le SARIMA annonce « 95 % de chances que la vraie valeur soit dans cette fourchette », la vraie valeur y est en réalité **93,1 %** du temps sur le test. C’est presque juste, mais un peu trop optimiste, parce que les erreurs ne suivent pas parfaitement la courbe en cloche.'));

c.push(H2('9. Le VAR, Granger et Johansen'));
c.push(P('**Le VAR (modèle vectoriel autorégressif).** Au lieu de modéliser la pollution seule, on modélise **les 4 séries ensemble** : pollution, humidité, pression et vent. Chacune est expliquée par les 2 derniers jours de toutes les autres. Le choix de 2 jours est confirmé par 4 critères différents, tous d’accord.'));
c.push(...exemple('C’est comme une équipe de 4 joueurs : pour deviner ce que fera l’un d’eux, on regarde ce qu’ont fait les quatre lors des deux derniers matchs.'));
c.push(P('**Les contrôles du VAR.** Il est **stable** (ses prévisions n’explosent pas), ses erreurs n’ont plus de mémoire (p = 0,58), mais comme le SARIMA, elles ne suivent pas la courbe en cloche et leur taille varie.'));
c.push(P('**Le test de Granger.** Il pose la question : « connaître le vent d’hier aide-t-il à prévoir la pollution d’aujourd’hui ? »'));
c.push(...table([
  ['Question', 'p-value', 'Réponse'],
  ['Le vent aide-t-il à prévoir la pollution ?', '< 0,001', 'Oui, très clairement'],
  ['La pression aide-t-elle à prévoir la pollution ?', '< 0,001', 'Oui, très clairement'],
  ['L’humidité aide-t-elle à prévoir la pollution ?', '0,084', 'Non au seuil de 5 % (limite)'],
  ['La pollution aide-t-elle à prévoir le vent ?', '0,569', 'Non'],
  ['La pollution aide-t-elle à prévoir l’humidité ?', '0,898', 'Non'],
  ['La pollution aide-t-elle à prévoir la pression ?', '0,016', 'Oui en apparence, mais probablement un hasard'],
], [5, 1.4, 3.6], 'Les principaux résultats du test de Granger', true));
c.push(P('La météo influence la pollution, et pas l’inverse : c’est logique. Le vent disperse les particules ; les changements de pression accompagnent l’arrivée d’une nouvelle masse d’air. Le résultat « pollution → pression » n’a aucune logique physique : on a fait 12 tests, et avec autant de tests, un faux positif est probable. Avec la correction de Bonferroni (diviser le seuil 0,05 par 12, soit 0,004), il n’est plus significatif.'));
c.push(...piege('« Granger » ne veut pas dire « cause » au sens physique. Cela veut dire « **aide à prévoir** ». Ne jamais dire « le vent cause la pollution » sans préciser « au sens de Granger ».'));
c.push(P('**Le test de Johansen (cointégration).** La cointégration concerne des séries qui **dérivent** mais restent liées sur le long terme. Si elle existe, on utilise un modèle spécial appelé **VECM**.'));
c.push(...exemple('Un maître et son chien en laisse : chacun se promène (ils dérivent), mais la laisse les empêche de trop s’éloigner. La cointégration, c’est la laisse. Le VECM, c’est le modèle qui tient compte de la laisse.'));
c.push(P('On a testé l’humidité et la pression (les deux séries pour lesquelles les tests hésitaient). Résultat : **rang plein** (221,7 > 20,0 puis 33,6 > 9,2). Cela veut dire que les deux séries **ne dérivent pas** : elles sont stationnaires. Pas de dérive, donc pas de laisse à modéliser, donc **pas de VECM**. Le VAR classique est le bon modèle.'));
c.push(...retenir('Pas de VECM n’est pas un oubli : c’est la conclusion correcte du test de Johansen. Estimer un VECM sans justification aurait été une erreur de méthode.'));

c.push(H2('10. Le GARCH : modéliser la nervosité'));
c.push(P('**L’idée.** Les contrôles ont montré que la taille des erreurs change : il y a des périodes calmes et des périodes agitées. Le **GARCH** modélise cette **nervosité** (on dit aussi « volatilité ») : une journée agitée annonce d’autres journées agitées.'));
c.push(...exemple('C’est comme l’humeur de quelqu’un : après une grosse dispute, on reste tendu plusieurs jours. Le GARCH mesure combien de temps dure la tension.'));
c.push(P('**Le choix.** On a comparé trois versions. La meilleure est le **GARCH(1,1) avec loi de Student** : la loi de Student accepte mieux les valeurs extrêmes que la courbe en cloche, ce qui colle à nos données.'));
c.push(P('**Le résultat principal : α + β = 0,99.** Ce nombre mesure la durée de la nervosité. Proche de 1, il signifie qu’une période agitée dure **très longtemps**, plusieurs mois. Le pic de nervosité se situe entre le 18 décembre 2014 et le 4 janvier 2015.'));
c.push(...figure('09_volatilite_garch.png', 'La nervosité de la pollution : elle monte chaque hiver (bandes bleues)'));
c.push(P('**Le contrôle.** Après le GARCH, il ne reste plus d’effet de nervosité dans les erreurs (p = 0,66) : le problème est réglé. **Limite** : la nervosité revient chaque hiver de façon très régulière. Une partie de ce que le GARCH mesure est sans doute simplement la saison.'));

c.push(H2('11. Les réseaux de neurones : LSTM et GRU'));
c.push(P('**L’idée.** Un réseau de neurones est un programme qui apprend seul à partir d’exemples, sans qu’on lui donne de formule. On lui montre **14 jours** de données (pollution, météo, moment de l’année), et il doit deviner **les 7 jours suivants**. On lui donne environ 1 300 exemples.'));
c.push(P('**LSTM et GRU** sont deux variantes de réseaux « à mémoire », conçus pour les séries temporelles. On leur donne exactement la même taille (une couche de 32 neurones) pour les comparer équitablement. Ils sont programmés en R avec le package torch.'));
c.push(P('**Les précautions prises :**'));
c.push(B('**Normalisation** : toutes les variables sont ramenées entre 0 et 1, sinon la pression (environ 1 000) écraserait le vent (environ 2). Les bornes sont calculées seulement sur les données d’apprentissage, pour ne pas « tricher » avec le test.'));
c.push(B('**Dropout (0,2)** : pendant l’apprentissage, on éteint au hasard 20 % des neurones. Cela empêche le réseau d’apprendre par cœur.'));
c.push(B('**Arrêt anticipé** : on arrête l’apprentissage quand le réseau ne progresse plus depuis 10 étapes, et on garde sa meilleure version.'));
c.push(B('**Graine fixée (42)** : le hasard est contrôlé, donc on retrouve exactement les mêmes résultats à chaque exécution.'));
c.push(...exemple('Apprendre par cœur (le « surapprentissage »), c’est comme un élève qui retient les réponses des annales sans comprendre : il a 20/20 sur les annales et rate le vrai examen. Le dropout et l’arrêt anticipé l’obligent à comprendre plutôt qu’à mémoriser.'));
c.push(P('**La validation walk-forward.** Pour vérifier les réseaux, on fait 5 essais successifs : chaque fois, on apprend sur tout le passé et on teste sur les 60 jours suivants. On ne mélange jamais passé et futur.'));
c.push(...table([
  ['Essai (60 jours)', '1', '2', '3', '4', '5', 'Moyenne'],
  ['LSTM', '114,4', '78,4', '44,7', '40,5', '41,7', '63,9'],
  ['GRU', '116,0', '79,6', '44,8', '40,7', '42,0', '64,6'],
], [2, 1, 1, 1, 1, 1, 1.4], 'Erreur (RMSE) des réseaux sur les 5 essais'));
c.push(...clair('L’erreur passe de 115 (essai d’hiver) à 40 (essais d’été). LSTM et GRU sont presque identiques. **C’est la saison qui fait la difficulté, pas le choix du réseau.**'));

c.push(H2('12. L’hybride et Prophet'));
c.push(P('**L’hybride SARIMA + LSTM** (méthode de Zhang, 2003). Le SARIMA fait la prévision, puis un LSTM essaie de **corriger ses erreurs**, en utilisant la météo récente que le SARIMA ignore. Résultat : il réduit la variance de l’erreur d’environ 36 % à la fin de l’été 2016, mais presque rien en hiver (115,3 contre 115,6). Il a appris ses corrections sur d’autres saisons, et elles ne s’appliquent pas à l’hiver.'));
c.push(P('**Prophet** est un outil créé par Meta (Facebook). Il découpe la série en tendance, saisons (année, semaine) et effets des jours fériés chinois (Nouvel An chinois, fête nationale). Il est simple et lisible, mais il ne regarde **pas** les derniers jours observés : sa prévision est la même quel que soit le jour de départ, et son erreur est identique à 1 jour et à 7 jours.'));

c.push(H2('13. La comparaison des modèles'));
c.push(P('**Le protocole.** Dans les 147 jours de test, on choisit **141 jours de départ**. À chaque départ, chaque modèle prévoit les 7 jours suivants, et on compare avec la réalité. Les modèles ont appris une seule fois, sur la période d’apprentissage.'));
c.push(P('**Les mesures d’erreur.**'));
c.push(B('**MAE** (erreur absolue moyenne) : de combien on se trompe en moyenne, en µg/m³.'));
c.push(B('**RMSE** (racine de l’erreur quadratique moyenne) : pareil, mais les grosses erreurs comptent beaucoup plus. C’est la mesure principale du projet.'));
c.push(B('**MSE** : la RMSE au carré.'));
c.push(B('**MAPE** : l’erreur moyenne en pourcentage de la vraie valeur.'));
c.push(...exemple(
  'Sur 3 jours, la vraie pollution vaut 100, 50 et 200 ; le modèle a prévu 80, 70 et 150. Les erreurs sont 20, 20 et 50.',
  'MAE = (20 + 20 + 50) / 3 = **30**.',
  'RMSE = racine de [(20² + 20² + 50²) / 3] = racine de 1 100 = **33,2** : plus grand que la MAE, car l’erreur de 50 pèse lourd.',
  'MAPE = (20/100 + 20/50 + 50/200) / 3 = (20 % + 40 % + 25 %) / 3 = **28,3 %**.'));
c.push(...table([
  ['Modèle', 'RMSE', 'MAE', 'MAPE (%)', 'RMSE à 1 jour'],
  ['GRU', '110,2', '73,6', '81,5', '91,4'],
  ['LSTM', '111,2', '74,1', '80,7', '98,1'],
  ['**VAR(2)**', '**113,6**', '**74,8**', '**73,5**', '**90,6**'],
  ['Hybride SARIMA + LSTM', '115,3', '76,3', '74,1', '97,6'],
  ['SARIMA', '115,6', '76,4', '73,7', '98,2'],
  ['Prophet', '116,7', '78,0', '76,1', '116,7'],
  ['Prévision naïve', '132,2', '99,0', '170,8', '94,3'],
], [3.4, 1.4, 1.4, 1.4, 1.8], 'Les résultats sur le test (erreurs en µg/m³ ; plus c’est petit, mieux c’est)'));
c.push(P('La **prévision naïve** (« demain sera comme aujourd’hui ») sert de référence minimale : un modèle qui ne la bat pas est inutile.'));
c.push(...figure('11_rmse_horizon.png', 'L’erreur selon le nombre de jours d’avance', 520));
c.push(P('**Ce qu’on lit :**'));
c.push(B('**Tous les modèles battent la prévision naïve** sur l’ensemble des 7 jours (110 à 117 contre 132).'));
c.push(B('**Ils sont très proches entre eux** : de 110 à 117, soit environ 6 % d’écart entre le meilleur et le moins bon.'));
c.push(B('**À 1 jour, le VAR est le meilleur** (90,6). La prévision naïve (94,3) est difficile à battre à 1 jour, car demain ressemble beaucoup à aujourd’hui.'));
c.push(B('**Après 3 jours, plus aucun modèle ne progresse** : ils reviennent tous vers le niveau moyen de la saison.'));
c.push(B('**L’erreur reste élevée** (MAPE d’environ 75 %), car le test ne contient que l’hiver.'));
c.push(P('**Le test de Diebold-Mariano.** Il sert à dire si un modèle est **vraiment** meilleur qu’un autre ou si l’écart vient du hasard. Résultats : tous les modèles sont vraiment meilleurs que la prévision naïve (p < 0,001) ; SARIMA et Prophet sont à égalité (p = 0,45) ; mais presque toutes les autres différences sont « significatives », même LSTM contre GRU pour 1 µg/m³ d’écart (p = 0,04).'));
c.push(...clair('Les modèles se trompent **les mêmes jours** (les jours de changement de temps). Leurs différences sont donc très régulières, et le test les déclare significatives même quand elles sont minuscules. **« Statistiquement significatif » ne veut pas dire « important en pratique ».**'));

c.push(H2('14. La conclusion et le choix du modèle'));
c.push(P('**Le modèle recommandé : le VAR(2).** Il n’a pas la plus petite erreur globale (il est à 3 % du GRU), mais :'));
c.push(B('il est **le meilleur à 1 jour**, l’horizon le plus utile pour une alerte ;'));
c.push(B('on **comprend** ce qu’il fait (le rôle du vent et de la pression), on peut donc justifier une alerte ;'));
c.push(B('il donne des **fourchettes de prévision** (les réseaux non) ;'));
c.push(B('il est **instantané** à calculer (moins d’une seconde, contre environ 50 secondes par réseau) et ses résultats sont stables.'));
c.push(P('**Pourquoi les modèles se valent ?** Parce que la limite vient de l’**information disponible**, pas de la méthode. Ce qui fait vraiment bouger la pollution, c’est la météo **à venir** (le vent de demain), et aucun modèle ne la connaît. Un modèle plus compliqué ne peut pas deviner une information qu’il n’a pas.'));
c.push(P('**Les limites du projet :**'));
c.push(B('le test ne couvre qu’**un seul hiver** ;'));
c.push(B('une **seule station** a été étudiée ;'));
c.push(B('la moyenne par jour **cache les pics** de pollution d’une heure ;'));
c.push(B('les modèles n’utilisent **pas les prévisions météo**, qui seraient la meilleure amélioration ;'));
c.push(B('les réseaux de neurones dépendent du hasard de départ (graine) et ne donnent pas de fourchette.'));
c.push(...retenir('Tous les modèles battent la référence naïve, mais se valent entre eux. Le VAR(2) est le meilleur compromis. Au-delà de 2 à 3 jours, il faudrait la météo prévue pour aller plus loin.'));

c.push(H2('15. R et Python'));
c.push(P('Le cours demande le code des modèles classiques dans les deux langages. **R est notre langage principal** : le notebook notebook_R.Rmd fait toute l’étude, et tous les chiffres et figures du rapport en viennent (exécution complète en environ 14 minutes). **Python** (notebook_python.ipynb) refait l’étude pour vérifier : on retrouve les mêmes résultats pour le SARIMA (115,6 contre 115,7) et le VAR (113,6 dans les deux). Les réseaux diffèrent d’environ 1 µg/m³, ce qui est normal (ils démarrent d’un hasard différent selon le logiciel).'));

c.push(H2('16. La partie IA générative (ce qu’il reste à faire)'));
c.push(P('Le cours demande de comparer notre interprétation avec celle d’un chatbot (ChatGPT, Claude, Gemini…). Le protocole est dans le fichier annexes/llm_prompts.md :'));
c.push(N('**Écrire d’abord notre propre interprétation**, avec nos mots, avant de demander quoi que ce soit au chatbot.', 2));
c.push(N('Poser les **3 questions** déjà rédigées, chacune dans une conversation neuve, et coller les réponses en entier.', 2));
c.push(N('**Comparer** : où le chatbot a raison, où il se trompe, en citant ses phrases et en corrigeant avec nos résultats.', 2));
c.push(N('Remplir la section 8 du rapport (passages surlignés en jaune) et déclarer honnêtement l’aide de l’IA dans le projet (section 8.5).', 2));
c.push(...piege('Erreurs typiques d’un chatbot à repérer : conseiller de différencier (alors que d = 0), proposer un VECM (alors que Johansen l’exclut), déclarer le réseau de neurones « meilleur » sur la seule RMSE, dire que le vent « cause » la pollution, inventer des chiffres, qualifier de « bonne » une erreur de 75 %.'));

// ===================== PARTIE 2 =====================
c.push(H1('Partie 2 — Questions probables du jury et réponses'));
c.push(P('Les réponses sont courtes : c’est ce qu’il faut dire en premier. La mention « si le jury insiste » donne le détail à ajouter si on vous pousse plus loin. Répondez toujours en citant un résultat chiffré : c’est ce qui montre que vous maîtrisez le projet.'));

c.push(H2('Conseils pour répondre'));
c.push(B('**Commencez par la conclusion** en une phrase : « Tous les modèles battent la prévision naïve, mais se valent ; le VAR est le meilleur compromis ; il manque la météo future. » Puis déroulez.'));
c.push(B('**Citez toujours un chiffre** pour appuyer une affirmation : c’est ce qui convainc le jury.'));
c.push(B('**Dites spontanément les limites** (un seul hiver, une seule station) avant que le jury ne les relève.'));
c.push(B('**Si vous ne savez pas**, dites-le honnêtement et proposez comment vous le vérifieriez. C’est mieux qu’une réponse inventée.'));
c.push(B('**Gardez le notebook R ouvert** (notebook_R.html) pour montrer un résultat si on vous le demande.'));
c.push(H2('A. Le sujet et les données'));
c.push(...QR('Pourquoi avoir choisi ce sujet ?',
  'Parce que la pollution de Pékin réunit toutes les difficultés du cours : une saison très forte (le chauffage en hiver), une tendance liée aux politiques publiques, des épisodes extrêmes, et une dépendance à la météo qui justifie un modèle à plusieurs variables (le VAR).'));
c.push(...QR('Pourquoi la station Dongsi ?',
  'C’est une station urbaine du centre-ville, représentative de l’exposition de la population. Elle a aussi peu de données manquantes (2,1 % des heures pour PM2.5).',
  'Nos conclusions ne s’appliquent qu’à cette station ; les stations en périphérie (moins polluées) pourraient donner un classement différent. C’est une limite reconnue.'));
c.push(...QR('Pourquoi passer des données horaires aux données journalières ?',
  'Notre question porte sur la prévision à plusieurs jours, pour des alertes. La moyenne journalière est l’échelle utilisée par les normes sanitaires, et elle réduit le bruit des variations d’heure en heure.',
  'Le prix à payer : on perd les pics d’une heure, qui comptent pour la santé. C’est dans nos limites.'));
c.push(...QR('Comment avez-vous traité les valeurs manquantes ?',
  'Une moyenne journalière calculée sur moins de 18 heures sur 24 est rejetée (33 jours, 2,3 %), puis remplacée par interpolation linéaire entre les jours voisins.',
  'Les jours manquants sont isolés, donc l’interpolation est raisonnable. Elle sous-estime un peu la variabilité de ces jours, mais sur 2,3 % des données l’effet est négligeable.'));
c.push(...QR('Pourquoi ne pas mélanger les données au hasard pour le test ?',
  'Parce qu’en série temporelle, l’ordre compte : mélanger reviendrait à apprendre avec le futur pour prévoir le passé. On coupe donc dans l’ordre : les 1 314 premiers jours pour apprendre, les 147 derniers pour tester.'));
c.push(...QR('Votre test ne contient que l’hiver. Est-ce un problème ?',
  'Oui, c’est une limite, et nous la signalons. Les erreurs mesurées décrivent la performance en hiver, la saison la plus difficile. La validation croisée montre que les erreurs sont presque 3 fois plus faibles en été (40 contre 115).',
  'Le classement des modèles pourrait changer sur un été ou un autre hiver. Une évaluation sur plusieurs années serait nécessaire pour une conclusion définitive.'));

c.push(H2('B. L’exploration et la stationnarité'));
c.push(...QR('Pourquoi utiliser le logarithme ?',
  'La pollution est très asymétrique (asymétrie de 1,82) : quelques jours énormes. Le logarithme ramène l’asymétrie à −0,45 et rend la variance plus stable. Les modèles raisonnent alors en pourcentages, ce qui correspond au caractère multiplicatif du phénomène.'));
c.push(...QR('Pourquoi n’avez-vous pas différencié la série (d = 0) ?',
  'Parce que les deux tests sont d’accord : ADF rejette la racine unitaire (p < 0,01) et KPSS ne rejette pas la stationnarité autour d’une tendance (p > 0,10). La série est stationnaire autour d’une tendance, qu’on ajoute au modèle comme variable.',
  'L’ACF le confirme : elle tombe à zéro après 2 retards, sans décroissance lente. Et la série différenciée montre une signature de sur-différenciation (pic négatif au retard 2).'));
c.push(...QR('Pourquoi utiliser deux tests de stationnarité ?',
  'Parce qu’ils ont des hypothèses de départ opposées : ADF suppose une racine unitaire, KPSS suppose la stationnarité. S’ils concluent la même chose, la conclusion est solide ; s’ils divergent, le cas est ambigu.'));
c.push(...QR('Qu’avez-vous fait des valeurs aberrantes ?',
  'On les a détectées par un boxplot glissant sur 31 jours. Les 11 jours signalés sont tous des journées très propres, dues au vent du nord : des phénomènes réels. On les a gardées, car les supprimer effacerait l’effet du vent que le VAR doit justement capter.'));
c.push(...QR('Que montre la décomposition STL ?',
  'Une tendance en baisse d’environ 25 % jusqu’à fin 2015, une saison qui joue surtout sur la variabilité, et un reste plus dispersé en hiver.',
  'Avec seulement 3,6 années, la composante saisonnière jour par jour absorbe du bruit ; c’est pourquoi on représente la saison par 2 paires de termes de Fourier, plus lisses.'));

c.push(H2('C. Les modèles classiques'));
c.push(...QR('Comment avez-vous choisi l’ordre du SARIMA ?',
  'Par lecture de l’ACF et de la PACF après retrait de la tendance et de la saison : la PACF s’arrête après le retard 2, donc AR(2). La recherche automatique (auto.arima, critère AIC) confirme l’AR(2) et ajoute un terme hebdomadaire négligeable.'));
c.push(...QR('Pourquoi ne pas mettre une saison annuelle de 365 jours dans le SARIMA ?',
  'Avec seulement 3,6 années, un terme saisonnier de 365 jours serait mal estimé et très coûteux en calcul. Les termes de Fourier représentent la même saison avec seulement 4 paramètres.'));
c.push(...QR('Les résidus du SARIMA sont-ils satisfaisants ?',
  'En partie. Ils n’ont plus de mémoire (Ljung-Box non rejeté), donc le modèle a capté toute la dynamique. Mais ils ne sont pas normaux (Jarque-Bera rejeté) et leur variance change (ARCH-LM, p = 0,009).',
  'Conséquence : les intervalles à 95 % couvrent la vraie valeur 93,1 % du temps. Et l’effet ARCH justifie le GARCH.'));
c.push(...QR('Que signifie la causalité de Granger que vous trouvez ?',
  'Le passé du vent et de la pression améliore la prévision de la pollution (p < 0,001), alors que l’inverse n’est pas vrai. C’est cohérent avec la physique : le vent disperse les particules.',
  'C’est une causalité au sens de la prévision, pas une preuve de cause physique. Elle dépend aussi des variables incluses dans le modèle.'));
c.push(...QR('Pourquoi la pollution semble-t-elle prévoir la pression (p = 0,016) ?',
  'Il n’y a aucun mécanisme physique plausible. Nous avons fait 12 tests : avec la correction de Bonferroni (seuil 0,004), ce résultat n’est plus significatif. C’est probablement un faux positif, ou l’effet d’une variable commune (le passage d’un front).'));
c.push(...QR('Pourquoi n’y a-t-il pas de VECM ?',
  'Parce que le test de Johansen donne un rang plein : les séries sont stationnaires, il n’y a donc pas de relation de long terme entre séries qui dérivent. Un VECM ne serait pas justifié.',
  'Les statistiques de trace : 221,7 contre une valeur critique de 20,0 pour r = 0, et 33,6 contre 9,2 pour r ≤ 1. Les deux hypothèses sont rejetées, donc rang plein. Ce n’est pas un échec : c’est la conclusion correcte, et on l’assume.'));
c.push(...QR('Comment avez-vous choisi l’ordre du VAR ?',
  'Par les critères d’information, de 0 à 14 jours : AIC, BIC, HQ et FPE choisissent tous 2 jours. C’est cohérent avec l’AR(2) du SARIMA.'));
c.push(...QR('Que signifie α + β = 0,99 dans le GARCH ?',
  'C’est la persistance de la volatilité : une période agitée dure très longtemps, plusieurs mois. La nervosité culmine en hiver, avec un maximum fin décembre 2014 et début janvier 2015.',
  'Une persistance aussi proche de 1 suggère qu’une partie de cette « nervosité » est en fait une saison régulière de la variance. Un GARCH avec une variance saisonnière permettrait de le vérifier.'));
c.push(...QR('Pourquoi une loi de Student dans le GARCH ?',
  'Parce que les résidus ne sont pas normaux et ont des valeurs extrêmes. La loi de Student a des queues plus épaisses, et elle donne le meilleur critère BIC parmi les trois versions testées.'));

c.push(H2('D. Les réseaux de neurones'));
c.push(...QR('Comment avez-vous choisi les hyperparamètres des réseaux ?',
  'Fenêtre de 14 jours : elle couvre la mémoire de 2 à 3 jours vue sur l’ACF, avec une marge. Une seule couche de 32 neurones : avec environ 1 300 exemples, un réseau plus gros apprendrait par cœur. Dropout 0,2, optimiseur Adam, arrêt anticipé avec une patience de 10.'));
c.push(...QR('Comment savez-vous que le réseau n’apprend pas par cœur ?',
  'Les courbes d’erreur d’apprentissage et de validation descendent ensemble, sans s’écarter. Et l’arrêt anticipé garde la meilleure version avant toute dégradation.'));
c.push(...QR('Qu’est-ce que la validation walk-forward ?',
  'Une validation croisée qui respecte le temps : on apprend sur le passé et on teste sur les 60 jours suivants, 5 fois de suite. On ne mélange jamais passé et futur, contrairement à une validation croisée classique.'));
c.push(...QR('Pourquoi LSTM et GRU donnent-ils presque le même résultat ?',
  'Parce que la difficulté vient de la saison, pas de l’architecture : l’erreur passe de 40 en été à 115 en hiver pour les deux. Avec si peu de données, les deux cellules apprennent la même chose.'));
c.push(...QR('L’hybride ne sert donc à rien ?',
  'Il réduit la variance de l’erreur du SARIMA d’environ 36 % à la fin de l’été 2016, mais presque pas en hiver (115,3 contre 115,6). La correction apprise sur d’autres saisons ne se transfère pas à l’hiver. C’est un résultat honnête et instructif.'));

c.push(H2('E. L’évaluation et le choix du modèle'));
c.push(...QR('Pourquoi ne pas choisir le GRU, qui a la plus petite erreur ?',
  'Son gain est faible : 110,2 contre 113,6 pour le VAR, soit 3 %. Et le VAR est meilleur à 1 jour (90,6 contre 91,4), l’horizon le plus utile pour une alerte. Il est aussi interprétable, donne des fourchettes de prévision et ne dépend pas du hasard.'));
c.push(...QR('Pourquoi les réseaux ont-ils une meilleure RMSE mais une moins bonne MAPE ?',
  'La RMSE pénalise surtout les grosses erreurs, sur les pics : les réseaux les gèrent un peu mieux. La MAPE est en pourcentage : elle est très sensible aux journées propres, où une petite erreur fait un gros pourcentage. Les réseaux sont moins précis sur ces journées.'));
c.push(...QR('Une MAPE de 75 %, ce n’est pas très mauvais ?',
  'Si, l’erreur est élevée, et nous le disons. Elle s’explique par le test uniquement hivernal et par l’absence de météo future dans les modèles. La MAPE est aussi gonflée par les journées très propres. L’essentiel est que tous les modèles battent nettement la prévision naïve (MAPE de 171 %).'));
c.push(...QR('Que montre le test de Diebold-Mariano ?',
  'Que tous les modèles sont réellement meilleurs que la prévision naïve. Mais il juge significatives des différences minuscules (1 µg/m³ entre LSTM et GRU), parce que les modèles se trompent les mêmes jours. Significatif ne veut pas dire important en pratique.',
  'Il est calculé avec une variance de Newey-West et la correction de Harvey, parce que nos 141 prévisions se chevauchent (chacune couvre 7 jours).'));
c.push(...QR('Pourquoi l’erreur ne progresse-t-elle plus après 3 jours ?',
  'Parce que la mémoire de la série est de 2 à 3 jours. Au-delà, les modèles n’ont plus d’information et reviennent vers le niveau moyen de la saison. Pour prévoir plus loin, il faudrait connaître la météo future.'));
c.push(...QR('Comment amélioreriez-vous le projet ?',
  'En ajoutant les prévisions météo (vent, pression, inversions thermiques) comme variables d’entrée, comme dans les vrais systèmes d’alerte. Ensuite : utiliser plusieurs stations, les données horaires, tester sur plusieurs hivers, et réestimer les modèles régulièrement.'));

c.push(H2('F. Le code, la reproductibilité et l’IA'));
c.push(...QR('Pourquoi R et Python ?',
  'Le cours demande les modèles classiques dans les deux langages. R est notre langage principal ; Python refait l’étude pour vérifier. Les deux donnent les mêmes résultats pour le SARIMA et le VAR, ce qui valide nos calculs.'));
c.push(...QR('Vos résultats sont-ils reproductibles ?',
  'Oui. Les données sont téléchargées par le code, la graine du hasard est fixée à 42, et les versions des packages sont notées (requirements.txt pour Python, informations de session pour R). Le notebook R s’exécute de bout en bout en environ 14 minutes.'));
c.push(...QR('Avez-vous utilisé une IA pour ce projet ?',
  'Oui, et nous le déclarons dans le rapport. Elle a aidé pour le code et la rédaction. Nous avons dû détecter et corriger plusieurs erreurs : une détection d’aberrants qui déclarait 45 % des jours anormaux, un test de Granger qui donnait des p-values toutes nulles, et un mauvais calcul des degrés de liberté du test de Ljung-Box.',
  'Ces erreurs ne faisaient pas planter le code : seule une lecture critique des résultats les a révélées. C’est la principale leçon : l’IA fait gagner du temps, mais il faut savoir vérifier.'));
c.push(...QR('Quelles sont les limites des LLM pour ce type d’analyse ?',
  'Ils n’ont pas accès aux données : tout chiffre qu’ils donnent sans l’avoir reçu est inventé. Ils appliquent des recettes générales (différencier, choisir un réseau de neurones) même quand les tests disent le contraire, et confondent facilement corrélation et cause.'));

c.push(H2('G. Les questions pièges'));
c.push(...QR('Le vent cause-t-il la pollution ?',
  'Au sens de Granger, le vent aide à prévoir la pollution. C’est cohérent avec la physique (le vent disperse les particules), mais un test statistique de prévision ne prouve pas une cause.'));
c.push(...QR('La baisse de la pollution est-elle due au plan anti-pollution de 2013 ?',
  'Elle est compatible avec ce plan, mais nos données ne permettent pas de le prouver : la météo varie aussi d’une année à l’autre, et une seule série ne permet pas de séparer les deux effets.'));
c.push(...QR('Votre meilleur modèle est donc le GRU ?',
  'Non : le GRU a la plus petite erreur globale, mais le meilleur modèle pour l’usage visé est le VAR(2). Le choix dépend de l’usage, pas seulement d’un chiffre.'));
c.push(...QR('Pourquoi ne pas avoir fait de VECM, alors que c’était demandé ?',
  'Le cours demande de tester la cointégration et d’estimer un VECM si elle est présente. Le test de Johansen montre qu’elle ne l’est pas (séries stationnaires). Estimer un VECM aurait été une faute de méthode.'));
c.push(...QR('Vos intervalles de prévision sont-ils fiables ?',
  'Presque : l’intervalle à 95 % du SARIMA contient la vraie valeur 93,1 % du temps. Il est légèrement trop étroit, car les erreurs ne sont pas normales et leur variance augmente en hiver.'));

// ===================== PARTIE 3 =====================
c.push(H1('Partie 3 — Fiche mémo et plan de l’oral'));
c.push(H2('Les chiffres à connaître par cœur'));
c.push(...table([
  ['Élément', 'Valeur', 'À dire en une phrase'],
  ['Données', '1 461 jours (2013-2017)', '1 314 pour apprendre, 147 pour tester (un hiver)'],
  ['Pollution moyenne', '83 µg/m³ (max 567)', 'Très asymétrique : on passe au log'],
  ['Tendance', '−25 % jusqu’à fin 2015', 'Compatible avec le plan de 2013, non prouvé'],
  ['Différenciation', 'd = 0', 'Stationnaire autour d’une tendance (ADF + KPSS)'],
  ['Mémoire', 'AR(2)', 'Un épisode dure 2 à 3 jours'],
  ['VAR', 'Ordre 2', 'Choisi par les 4 critères'],
  ['Granger', 'Vent et pression, p < 0,001', 'La météo aide à prévoir la pollution'],
  ['Johansen', 'Rang plein', 'Séries stationnaires : pas de VECM'],
  ['GARCH', 'α + β = 0,99', 'La nervosité de l’hiver dure des mois'],
  ['Couverture', '93,1 %', 'Intervalles à 95 % légèrement trop étroits'],
  ['Meilleure RMSE', 'GRU 110,2', 'Seulement 3 % mieux que le VAR'],
  ['Modèle recommandé', 'VAR(2) : 113,6', 'Meilleur à 1 jour (90,6), explicable'],
  ['Prévision naïve', '132,2', 'Tous les modèles la battent'],
], [2.2, 2.6, 5], 'Fiche mémo', true));

c.push(H2('Le plan de l’oral (environ 15 minutes)'));
c.push(...table([
  ['#', 'Diapositive', 'Message principal', 'Qui ?'],
  ['1', 'Titre', 'Sujet, équipe, enseignant', ''],
  ['2', 'Problématique', 'Prévoir les pics pour alerter la population', ''],
  ['3', 'Données', 'UCI, Dongsi, règle des 18 h, test = un hiver', ''],
  ['4', 'Exploration', 'Log, saison sur la variabilité, tendance −25 %', ''],
  ['5', 'Stationnarité', 'ADF + KPSS : d = 0', ''],
  ['6', 'SARIMA', 'AR(2) + tendance + Fourier ; diagnostic', ''],
  ['7', 'VAR, Granger, Johansen', 'La météo précède la pollution ; pas de VECM', ''],
  ['8', 'GARCH', 'Nervosité hivernale, α + β = 0,99', ''],
  ['9', 'Réseaux et hybride', 'LSTM/GRU, walk-forward, hybride', ''],
  ['10', 'Résultats', 'Tableau des erreurs et erreur selon l’horizon', ''],
  ['11', 'Choix du modèle', 'VAR(2) ; Diebold-Mariano à lire avec prudence', ''],
  ['12', 'IA, limites, conclusion', 'Apport et erreurs de l’IA ; la météo future manque', ''],
], [0.6, 2.6, 5, 1.4], 'Plan de l’oral (colonne « Qui ? » à répartir entre vous trois)', true));

// ---------- document ----------
const doc = new Document({
  creator: 'Arij Tiss, Achraf Gharbi, Iyed Ouerghi',
  title: 'Guide de révision — prévision de la PM2.5 à Pékin',
  styles: {
    default: { document: { run: { font: 'Calibri', size: 22 } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: 'Calibri', size: 34, bold: true, color: '1F3864' },
        paragraph: { spacing: { before: 240, after: 200 }, keepNext: true, outlineLevel: 0,
          border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: '1F3864', space: 4 } } } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: 'Calibri', size: 27, bold: true, color: '2E5597' },
        paragraph: { spacing: { before: 300, after: 120 }, keepNext: true, outlineLevel: 1 } },
      { id: 'TOC1', name: 'toc 1', basedOn: 'Normal', next: 'Normal',
        run: { font: 'Calibri', size: 22, bold: true }, paragraph: { spacing: { before: 120, after: 40 } } },
      { id: 'TOC2', name: 'toc 2', basedOn: 'Normal', next: 'Normal',
        run: { font: 'Calibri', size: 20 }, paragraph: { spacing: { before: 0, after: 20 }, indent: { left: 300 } } },
    ],
  },
  numbering: { config: [
    { reference: 'puces', levels: [
      { level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } },
      { level: 1, format: LevelFormat.BULLET, text: '–', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 1080, hanging: 270 } } } },
    ] },
    { reference: 'num', levels: [
      { level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 300 } } } },
    ] },
  ] },
  features: { updateFields: true },
  sections: [{
    properties: { titlePage: true, page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } },
    headers: {
      default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT,
        border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: 'BFBFBF', space: 4 } },
        children: [new TextRun({ text: 'Guide de révision — Prévision de la PM2.5 à Pékin', size: 16, color: '808080' })] })] }),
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
Packer.toBuffer(doc).then((buf) => { fs.writeFileSync(OUT, buf); console.log('écrit :', OUT, `(${nFig} figures, ${nTab} tableaux, ${nQ} questions)`); });
