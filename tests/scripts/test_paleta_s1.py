"""Testes de scripts/paleta_s1.py e do uso dele em scripts/montar_video.py (D-20261210-2215-g).

Cobrem o que quem usa vê: a cor certa sai da paleta escolhida, a conversão para a legenda ASS
(&HAABBGGRR) não troca os canais, paleta/chave desconhecida falha explícito (RO-06), todas as paletas
têm as mesmas chaves (trocar de paleta não exige mudar código) e os tokens de estado mantêm contraste
mínimo de 3:1 contra o rack e o fundo de cada região.
"""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))

import montar_video  # noqa: E402
import paleta_s1  # noqa: E402


def _luminancia(c: tuple[int, int, int, float]) -> float:
    canais = [v / 255 for v in c[:3]]
    lin = [v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4 for v in canais]
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]


def _contraste(a, b) -> float:
    la, lb = sorted([_luminancia(a), _luminancia(b)], reverse=True)
    return (la + 0.05) / (lb + 0.05)


def test_D_20261210_2215_g_cor_le_a_paleta_pedida():
    assert paleta_s1.cor("grafite", "legenda") == (0xF2, 0xEE, 0xE4, 1.0)
    assert paleta_s1.cor("papel", "paperShadow")[3] == pytest.approx(0.22)


def test_D_20261210_2215_g_cor_ass_inverte_para_bbggrr():
    # papel: tinta #2B2B29 -> &H00292B2B (valor que a montagem usava fixo antes das paletas)
    assert paleta_s1.cor_ass("papel", "legenda") == "&H00292B2B"
    assert paleta_s1.cor_ass("grafite", "legenda") == "&H00E4EEF2"


def test_D_20261210_2215_g_cor_ass_converte_alfa_rgba():
    # highlight rgba(242,201,76,0.55): alfa ASS = (1 - 0,55) * 255 = 115 = 0x73
    assert paleta_s1.cor_ass("papel", "highlight") == "&H734CC9F2"


def test_D_20261210_2215_g_paleta_ou_chave_desconhecida_falha():
    with pytest.raises(KeyError):
        paleta_s1.cor("neon", "ok")
    with pytest.raises(KeyError):
        paleta_s1.cor("papel", "naoexiste")


def test_D_20261210_2215_g_todas_as_paletas_tem_as_mesmas_chaves():
    chaves = {nome: set(p) for nome, p in paleta_s1.le_paletas().items()}
    assert set(chaves) == {"papel", "grafite", "planta", "kraft"}
    referencia = chaves["papel"]
    assert all(c == referencia for c in chaves.values())
    assert all(len(p["regioes"]) == 3 for p in paleta_s1.le_paletas().values())


@pytest.mark.parametrize("nome", ["papel", "grafite", "planta", "kraft"])
@pytest.mark.parametrize("estado", ["ok", "load", "fail", "off"])
def test_D_20261210_2215_g_estado_contrasta_3_para_1(nome, estado):
    p = paleta_s1.paleta(nome)
    fundos = [p["rack"], *p["regioes"]]
    pior = min(_contraste(p[estado], f) for f in fundos)
    assert pior >= 3.0, f"{nome}.{estado}: contraste {pior:.2f} < 3:1"


def test_D_20261210_2215_g_paleta_do_video_le_o_roteiro():
    assert paleta_s1.paleta_do_video("002") == "grafite"
    assert paleta_s1.paleta_do_video("999-inexistente") == paleta_s1.PALETA_PADRAO


def test_D_20261210_2215_g_legenda_ass_usa_a_cor_da_paleta():
    batidas = [{"duracao": 2.0, "frases": [{"texto": "one two", "inicio": 0.0, "fim": 1.0}]}]
    ass = montar_video.gerar_ass(batidas, "16x9", paleta_s1.cor_ass("grafite", "legenda"))
    estilo = next(linha for linha in ass.splitlines() if linha.startswith("Style: L,"))
    assert ",&H00E4EEF2," in estilo
    assert "Dialogue: 0,0:00:00.00,0:00:01.00,L,one two" in ass
