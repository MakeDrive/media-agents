"""Paletas do S1 em Python: lê `PALETAS` de experimentos/estilos/s1-paleta/paleta.js (fonte única).

Por que existe: as cores do S1 moram num módulo JS (usado pelos estilos no navegador), mas o cartão de
fonte (`experimentos/estilos/cartao-fonte/renderiza.py`) e a montagem (`scripts/montar_video.py`) são
Python. Em vez de cada um ter literais ou um parser próprio (DRY), os dois leem por aqui.
Decisões: D-20261210-2122-f (paleta "papel técnico", sem brilho) e D-20261210-2215-g (família de 4
paletas, uma por vídeo, escolhida no campo `paleta` do JSON de narração).

Fluxo de dados:
    paleta.js (export const PALETAS = { papel: {...}, grafite: {...}, ... })
        -> le_paletas(): {nome: {chave: (r, g, b, alfa) | [(r, g, b, alfa), ...]}}
        -> cor(nome_paleta, chave) / paleta(nome) / paleta_do_video(video)
        -> renderiza.py (moldura, marca-texto) e montar_video.py (cor da legenda em ASS)

Python não importa módulo JS: o parser lê só os literais de cor ('#RRGGBB' ou 'rgba(r,g,b,a)') e as
listas de cores (`regioes`). Paleta, chave ou formato desconhecido falham explícito (RO-06), sem cor
reserva escondida.
"""

from __future__ import annotations

import json
import re
from functools import lru_cache
from pathlib import Path

RAIZ_REPO = Path(__file__).resolve().parent.parent
PALETA_JS = RAIZ_REPO / "experimentos" / "estilos" / "s1-paleta" / "paleta.js"
NARRACAO_DIR = RAIZ_REPO / "roteiros" / "narracao"
PALETA_PADRAO = "papel"

Cor = tuple[int, int, int, float]


def _cor(valor: str) -> Cor:
    """'#RRGGBB' ou 'rgba(r,g,b,a)' -> (r, g, b, alfa)."""
    if m := re.fullmatch(r"#([0-9A-Fa-f]{6})", valor):
        h = m.group(1)
        return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 1.0)
    if m := re.fullmatch(r"rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)", valor):
        return (int(m.group(1)), int(m.group(2)), int(m.group(3)), float(m.group(4)))
    raise ValueError(f"formato de cor desconhecido: {valor!r}")


@lru_cache(maxsize=4)
def le_paletas(caminho: Path = PALETA_JS) -> dict[str, dict[str, Cor | list[Cor]]]:
    """Lê todas as paletas do bloco `export const PALETAS = {...};`."""
    texto = caminho.read_text(encoding="utf-8")
    bloco = re.search(r"export const PALETAS = \{(.*?)\n\};", texto, re.S)
    if not bloco:
        raise ValueError(f"objeto PALETAS não achado em {caminho}")
    paletas: dict[str, dict[str, Cor | list[Cor]]] = {}
    for nome, corpo in re.findall(r"^  (\w+): \{(.*?)^  \},", bloco.group(1), re.S | re.M):
        cores: dict[str, Cor | list[Cor]] = {k: _cor(v) for k, v in re.findall(r"(\w+):\s*'([^']+)'", corpo)}
        for k, lista in re.findall(r"(\w+):\s*\[([^\]]*)\]", corpo):
            cores[k] = [_cor(v) for v in re.findall(r"'([^']+)'", lista)]
        paletas[nome] = cores
    if not paletas:
        raise ValueError(f"nenhuma paleta lida de {caminho}")
    return paletas


def nomes() -> list[str]:
    """Nomes das paletas disponíveis (ordem do arquivo)."""
    return list(le_paletas())


def paleta(nome: str) -> dict[str, Cor | list[Cor]]:
    """Uma paleta inteira; nome desconhecido falha explícito."""
    todas = le_paletas()
    if nome not in todas:
        raise KeyError(f"paleta desconhecida: {nome!r} (disponíveis: {', '.join(todas)})")
    return todas[nome]


def cor(nome_paleta: str, chave: str) -> Cor:
    """Cor `chave` da paleta `nome_paleta` como (r, g, b, alfa); chave ausente ou lista falha explícito."""
    valor = paleta(nome_paleta).get(chave)
    if valor is None:
        raise KeyError(f"cor {chave!r} ausente na paleta {nome_paleta!r}")
    if isinstance(valor, list):
        raise TypeError(f"{chave!r} é uma lista de cores; use paleta({nome_paleta!r})[{chave!r}]")
    return valor


def paleta_do_video(video: str, narracao_dir: Path = NARRACAO_DIR) -> str:
    """Campo `paleta` de roteiros/narracao/<video>.json; sem arquivo ou sem campo, a padrão."""
    caminho = narracao_dir / f"{video}.json"
    if not caminho.exists():
        return PALETA_PADRAO
    nome = json.loads(caminho.read_text(encoding="utf-8")).get("paleta") or PALETA_PADRAO
    paleta(nome)  # valida: nome inválido no roteiro falha aqui, não no meio do render
    return nome


def cor_ass(nome_paleta: str, chave: str) -> str:
    """Cor no formato ASS `&HAABBGGRR` (alfa ASS: 00 = opaco, FF = transparente)."""
    r, g, b, a = cor(nome_paleta, chave)
    alfa_ass = round((1.0 - a) * 255)
    return f"&H{alfa_ass:02X}{b:02X}{g:02X}{r:02X}"
