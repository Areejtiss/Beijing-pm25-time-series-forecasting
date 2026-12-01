"""Convertit notebook_R.Rmd en notebook_R.ipynb (noyau R « ir ») pour l'exécuter dans Jupyter.

Usage : venv/Scripts/python.exe outils/rmd_vers_ipynb.py notebook_R.Rmd notebook_R.ipynb

Le .Rmd reste la source : relancer ce script après chaque modification du .Rmd.
- Chaque bloc ```{r ...}``` devient une cellule de code ; fig.width / fig.height deviennent
  options(repr.plot.width, repr.plot.height) (Jupyter ignore les options de bloc knitr).
- Le texte devient des cellules Markdown. Un paragraphe qui contient du R en ligne (`r expr`)
  devient une cellule de code masquée qui affiche le texte avec les valeurs calculées.
"""
import re
import sys

import nbformat
from nbformat.v4 import new_code_cell, new_markdown_cell, new_notebook

LARGEUR, HAUTEUR = 11, 4.5            # tailles par défaut du .Rmd (knitr::opts_chunk$set)
CHUNK = re.compile(r'^```\{r\s*([^}]*)\}\s*$')
INLINE = re.compile(r'`r ([^`]+)`')


def options_bloc(entete):
    """Lit fig.width / fig.height dans l'en-tête du bloc (ex. 'diag, fig.height=6')."""
    opts = dict(re.findall(r'(fig\.width|fig\.height)\s*=\s*([0-9.]+)', entete))
    return float(opts.get('fig.width', LARGEUR)), float(opts.get('fig.height', HAUTEUR))


def chaine_r(texte):
    return '"' + texte.replace('\\', '\\\\').replace('"', '\\"').replace('\n', '\\n') + '"'


def cellules_texte(bloc):
    """Découpe le texte en paragraphes ; ceux qui contiennent du R en ligne sont calculés par R."""
    cellules, courant = [], []

    def vider():
        md = '\n'.join(courant).strip('\n')
        courant.clear()
        if not md.strip():
            return
        if INLINE.search(md):
            morceaux, pos = [], 0
            for m in INLINE.finditer(md):
                morceaux.append(chaine_r(md[pos:m.start()]))
                morceaux.append(f'({m.group(1).strip()})')
                pos = m.end()
            morceaux.append(chaine_r(md[pos:]))
            code = 'IRdisplay::display_markdown(paste0(\n  ' + ',\n  '.join(morceaux) + '))'
            cellules.append(new_code_cell(code, metadata={'jupyter': {'source_hidden': True}, 'tags': ['texte-calcule']}))
        else:
            cellules.append(new_markdown_cell(md))

    for ligne in bloc:
        # un titre ou une ligne vide termine le paragraphe en cours
        if ligne.startswith('#') or not ligne.strip():
            vider()
            if ligne.strip():
                courant.append(ligne)
                vider()
        else:
            courant.append(ligne)
    vider()
    return cellules


def convertir(src, dst):
    lignes = open(src, encoding='utf-8').read().split('\n')

    # En-tête YAML : titre et sous-titre en première cellule
    cellules = []
    if lignes[0].strip() == '---':
        fin = lignes.index('---', 1)
        yaml = '\n'.join(lignes[1:fin])
        titre = re.search(r'^title:\s*"(.*)"', yaml, re.M)
        sous = re.search(r'^subtitle:\s*"(.*)"', yaml, re.M)
        entete = f'# {titre.group(1)}' if titre else ''
        if sous:
            entete += f'\n\n*{sous.group(1)}*'
        entete += ('\n\n> Version Jupyter générée automatiquement depuis `notebook_R.Rmd` (la source) par '
                   '`outils/rmd_vers_ipynb.py`. Noyau : **R**. Menu *Run → Run All Cells* (environ 15 minutes).')
        cellules.append(new_markdown_cell(entete))
        lignes = lignes[fin + 1:]

    texte, i = [], 0
    while i < len(lignes):
        m = CHUNK.match(lignes[i])
        if not m:
            texte.append(lignes[i])
            i += 1
            continue
        cellules += cellules_texte(texte)
        texte = []
        j = i + 1
        while not lignes[j].startswith('```'):
            j += 1
        code = '\n'.join(lignes[i + 1:j]).strip('\n')
        l, h = options_bloc(m.group(1))
        if 'trace(' in code or 'plot(' in code or (l, h) != (LARGEUR, HAUTEUR):
            code = f'options(repr.plot.width = {l:g}, repr.plot.height = {h:g})\n' + code
        cellules.append(new_code_cell(code, metadata={'tags': [m.group(1).split(',')[0].strip()]} if m.group(1).strip() else {}))
        i = j + 1
    cellules += cellules_texte(texte)

    nb = new_notebook(cells=cellules, metadata={
        'kernelspec': {'name': 'ir', 'display_name': 'R 4.6 (projet)', 'language': 'R'},
        'language_info': {'name': 'R'},
    })
    nbformat.write(nb, dst)
    print(f'{dst} : {len(cellules)} cellules '
          f'({sum(c.cell_type == "code" for c in cellules)} code, {sum(c.cell_type == "markdown" for c in cellules)} texte)')


if __name__ == '__main__':
    convertir(sys.argv[1], sys.argv[2])
