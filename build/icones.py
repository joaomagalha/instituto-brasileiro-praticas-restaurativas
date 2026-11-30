#!/usr/bin/env python3
"""Gera os ícones próprios do site (30/11/2026): só os usados, no lugar do
Font Awesome inteiro vindo de fora.

Uso, na raiz do repositório:
    python3 build/icones.py <pasta com all.min.css e os fa-*.woff2 do Font Awesome 6.5.1>

Precisa do pyftsubset (pip install fonttools brotli).
Ícone novo no site (ou no painel): rodar de novo e subir os arquivos gerados.
Sai com erro se um nome usado não existir no Font Awesome.
"""
import glob, re, shutil, subprocess, sys

origem = sys.argv[1]
pyftsubset = shutil.which("pyftsubset") or sys.exit("falta o pyftsubset")

NAO_SAO_ICONES = {"fa-solid", "fa-regular", "fa-brands"}
usados = set()
for padrao in ("*.html", "build/templates/*.html", "build/gerar.mjs", "assets/js/*.js"):
    for arquivo in glob.glob(padrao):
        usados |= set(re.findall(r"\bfa-[a-z0-9]+(?:-[a-z0-9]+)*", open(arquivo, encoding="utf-8").read()))
# o painel deixa escolher o ícone de cada formação: todas as opções entram
painel = open("painel/formacoes.html", encoding="utf-8").read()
usados |= set(re.findall(r'<option value="(fa-[a-z0-9-]+)"', painel)) | {"fa-shapes"}
usados -= NAO_SAO_ICONES

css = open(f"{origem}/all.min.css", encoding="utf-8").read()
codigos = {}
for seletores, valor in re.findall(r'((?:\.fa-[a-z0-9-]+:before,?)+)\{content:"([^"]+)"\}', css):
    ponto = int(valor[1:], 16) if valor.startswith("\\") and len(valor) > 2 else ord(valor[-1])
    for nome in re.findall(r"\.(fa-[a-z0-9-]+):before", seletores):
        codigos[nome] = ponto
faltam = sorted(usados - set(codigos))
if faltam:
    sys.exit(f"não existem no Font Awesome: {faltam}")

pontos = {codigos[n] for n in usados}
# ícones que o próprio CSS do site desenha com content: "\fXXX"
for arquivo in glob.glob("assets/css/*.css"):
    if not arquivo.endswith("icones.css"):
        pontos |= {int(x, 16) for x in re.findall(r'content:\s*"\\(f[0-9a-f]{3})"', open(arquivo, encoding="utf-8").read())}

unicodes = ",".join(f"U+{p:04X}" for p in sorted(pontos))
for fonte, saida in (("fa-solid-900", "icones-solid"), ("fa-regular-400", "icones-regular"), ("fa-brands-400", "icones-brands")):
    subprocess.run([pyftsubset, f"{origem}/{fonte}.woff2", f"--unicodes={unicodes}", "--flavor=woff2",
                    "--layout-features=", f"--output-file=assets/fonts/{saida}.woff2"], check=True)


def face(familia, peso, arquivo):
    return (f'@font-face{{font-family:"{familia}";font-style:normal;font-weight:{peso};font-display:swap;'
            f'src:url("../fonts/{arquivo}.woff2") format("woff2")}}\n')


linhas = [
    "/*! Ícones: recorte do Font Awesome Free 6.5.1 por @fontawesome - https://fontawesome.com\n"
    " * Licença: https://fontawesome.com/license/free (ícones CC BY 4.0, fontes SIL OFL 1.1, código MIT)\n"
    " * Gerado por build/icones.py. Não editar à mão. */\n",
    face("Font Awesome 6 Free", 900, "icones-solid"),
    face("Font Awesome 6 Free", 400, "icones-regular"),
    face("Font Awesome 6 Brands", 400, "icones-brands"),
    ".fa-solid,.fa-regular,.fa-brands{-moz-osx-font-smoothing:grayscale;-webkit-font-smoothing:antialiased;"
    "display:var(--fa-display,inline-block);font-style:normal;font-variant:normal;line-height:1;text-rendering:auto}\n",
    '.fa-solid,.fa-regular{font-family:"Font Awesome 6 Free"}\n',
    '.fa-brands{font-family:"Font Awesome 6 Brands";font-weight:400}\n',
    ".fa-solid{font-weight:900}\n.fa-regular{font-weight:400}\n",
]
linhas += [f'.{n}:before{{content:"\\{codigos[n]:x}"}}\n' for n in sorted(usados)]
open("assets/css/icones.css", "w", encoding="utf-8").write("".join(linhas))
print(f"{len(usados)} ícones, {len(pontos)} desenhos")
