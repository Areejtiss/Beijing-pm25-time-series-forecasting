"""Schéma du workflow du projet (figure du speech). Usage : venv/Scripts/python.exe presentation/schema_workflow.py"""
import os
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch

ICI = os.path.dirname(os.path.abspath(__file__))
ETAPES = [
    ('1. Données', 'UCI n° 501\nstation Dongsi\nhoraire, 2013-2017'),
    ('2. Préparation', 'moyennes journalières\nrègle des 18 h\ntrain 1 314 j / test 147 j'),
    ('3. Exploration', 'log, saison sur la variance\ntendance −25 %\n11 aberrants gardés'),
    ('4. Stationnarité', 'ADF + KPSS croisés\n→ d = 0\n(pas de différenciation)'),
    ('5. Modèles classiques', 'SARIMA AR(2), VAR(2)\nGranger, Johansen\nGARCH(1,1)-Student'),
    ('6. Modèles avancés', 'LSTM / GRU (torch)\nhybride SARIMA + LSTM\nProphet'),
    ('7. Évaluation', '141 origines × 7 jours\nRMSE, MAE, MAPE\nDiebold-Mariano'),
    ('8. Conclusion et IA', 'VAR(2) recommandé\nlimite : météo future\nanalyse critique d’un LLM'),
]
COUL = ['#1F3864'] * 4 + ['#2E5597'] * 2 + ['#C55A11', '#2E7D32']

fig, ax = plt.subplots(figsize=(13, 5.2))
ax.set_xlim(0, 13); ax.set_ylim(0, 5.2); ax.axis('off')
L, H, X0, PAS = 2.75, 1.85, 0.35, 3.2
for i, ((titre, texte), coul) in enumerate(zip(ETAPES, COUL)):
    ligne, col = divmod(i, 4)
    x, y = X0 + col * PAS, 3.25 if ligne == 0 else 0.15
    ax.add_patch(FancyBboxPatch((x, y), L, H, boxstyle='round,pad=0.02,rounding_size=0.12', fc=coul, ec='none'))
    ax.text(x + L / 2, y + H - 0.33, titre, ha='center', va='center', color='white', fontsize=12, fontweight='bold')
    ax.text(x + L / 2, y + 0.72, texte, ha='center', va='center', color='white', fontsize=9.4, linespacing=1.4)
    if col < 3:   # flèche vers la boîte suivante de la même ligne
        ax.annotate('', xy=(x + PAS - 0.02, y + H / 2), xytext=(x + L + 0.02, y + H / 2),
                    arrowprops=dict(arrowstyle='-|>', color='#7F7F7F', lw=2))
# passage de la ligne 1 à la ligne 2 : coude depuis la boîte 4 vers la boîte 5
xa, xb = X0 + 3 * PAS + L / 2, X0 + L / 2
ax.plot([xa, xa], [3.25, 2.6], color='#7F7F7F', lw=2)
ax.plot([xa, xb], [2.6, 2.6], color='#7F7F7F', lw=2)
ax.annotate('', xy=(xb, 0.15 + H + 0.02), xytext=(xb, 2.62), arrowprops=dict(arrowstyle='-|>', color='#7F7F7F', lw=2))
ax.text(6.5, 2.78, 'Chaque étape est justifiée par un test ou un diagnostic', ha='center', fontsize=10.5,
        color='#404040', style='italic', bbox=dict(fc='white', ec='none', pad=2))
plt.savefig(os.path.join(ICI, 'workflow.png'), dpi=170, bbox_inches='tight', facecolor='white')
print('workflow.png écrit')
