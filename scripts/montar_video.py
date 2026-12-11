"""Monta o vídeo final: clipes visuais por batida + narração sintética + legenda em inglês queimada.

Fluxo de dados:
    <narracao>/tempos.json + <narracao>/<batida>.wav   (gerados por scripts/narrar.py)
    <clipes>/<batida>-<proporcao>.mp4                   (b-roll procedural do estilo, sem áudio)
        ──► montar_video.py ──► <saida>.mp4 (H.264 + AAC, faststart) e <saida>.ass (legenda usada)

- Cada clipe é ajustado à duração exata da narração da sua batida: se for mais curto, o vídeo desacelera
  até `DESACELERACAO_MAXIMA` e o resto é preenchido congelando o último quadro; se for mais longo, é cortado.
  O ideal é o estilo renderizar cada clipe já na duração da narração (`--duration` do render do estilo).
- A legenda (cor sólida sem contorno, D-20261210-2122-f) usa a cor `legenda` da paleta S1 do vídeo
  (`--paleta`, lida por scripts/paleta_s1.py de experimentos/estilos/s1-paleta/paleta.js;
  D-20261210-2215-g) e vem dos tempos EXATOS de cada frase (`tempos.json`), quebrada em pedaços curtos com tempo
  proporcional ao número de caracteres, e fica na faixa de baixo reservada pelo estilo (18% do quadro).
- `--batidas` escolhe um subconjunto (ex.: Shorts recortados do mesmo roteiro); a ordem é a da lista.

Regras: D-20261210-2005-y (ninguém em quadro; voz sintética; legenda em inglês queimada), RN-MID-13/I-MID-06
(nenhum texto ou áudio em português), RN-MID-14 (texto em tela só a legenda necessária), RN-MID-05 (sem
música ou asset sem licença: não há trilha musical).

Uso:
    python scripts/montar_video.py --narracao /tmp/narr-002 --clipes <estilo>/out --proporcao 16x9 \
        --saida /tmp/002-longo.mp4 --paleta grafite
    python scripts/montar_video.py ... --proporcao 9x16 --batidas 01-hook,02-context --saida /tmp/002-short-a.mp4
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import paleta_s1

FPS = 30
DESACELERACAO_MAXIMA = 1.6  # acima disso o movimento fica artificial; congela o último quadro
RESOLUCAO = {"16x9": (1920, 1080), "9x16": (1080, 1920)}
# Pedaço de legenda: poucas palavras por vez para leitura no celular.
PALAVRAS_POR_PEDACO = {"16x9": 7, "9x16": 4}
FAIXA_DE_LEGENDA = 0.18  # fração de baixo do quadro reservada pelo estilo (CAPTION_SAFE_FRACTION)
# D-20261210-2122-f / rodada 1 de rodadas/esquema-tecnico.md: legenda branca com contorno grosso tinha
# cara de adesivo; a legenda é cor sólida sem contorno nem sombra. D-20261210-2215-g: a cor é o token
# `legenda` da paleta do vídeo (tinta nas paletas claras, papel nas escuras), convertida para &HAABBGGRR.
FONTE_LEGENDA = "Inter"


def _rodar(cmd: list[str]) -> None:
    resultado = subprocess.run(cmd, capture_output=True, text=True)
    if resultado.returncode != 0:  # RO-06: falha explícita com a saída do ffmpeg
        raise RuntimeError(f"falhou: {' '.join(cmd[:6])}...\n{resultado.stderr[-2000:]}")


def _duracao(arquivo: Path) -> float:
    saida = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(arquivo)],
        capture_output=True, text=True, check=True,
    )
    return float(saida.stdout.strip())


def pedacos_de_legenda(frase: dict, max_palavras: int) -> list[tuple[float, float, str]]:
    """Quebra uma frase em pedaços de até `max_palavras`, com tempo proporcional aos caracteres."""
    palavras = frase["texto"].split()
    grupos = [" ".join(palavras[i:i + max_palavras]) for i in range(0, len(palavras), max_palavras)]
    total = sum(len(g) for g in grupos) or 1
    inicio, fim = frase["inicio"], frase["fim"]
    pedacos, cursor = [], inicio
    for g in grupos:
        dur = (fim - inicio) * len(g) / total
        pedacos.append((cursor, cursor + dur, g))
        cursor += dur
    return pedacos


def _ts(segundos: float) -> str:
    cs = int(round(segundos * 100))
    return f"{cs // 360000}:{cs // 6000 % 60:02d}:{cs // 100 % 60:02d}.{cs % 100:02d}"


def gerar_ass(batidas: list[dict], proporcao: str, cor_ass: str) -> str:
    """Gera a legenda ASS (estilo único, cor `cor_ass` em &HAABBGGRR, sem contorno, na faixa de baixo)."""
    largura, altura = RESOLUCAO[proporcao]
    fonte = 64 if proporcao == "9x16" else 52
    margem_v = int(altura * FAIXA_DE_LEGENDA * 0.35)
    linhas = [
        "[Script Info]", "ScriptType: v4.00+", f"PlayResX: {largura}", f"PlayResY: {altura}", "",
        "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, OutlineColour, BackColour, Bold, BorderStyle, "
        "Outline, Shadow, Alignment, MarginL, MarginR, MarginV",
        f"Style: L,{FONTE_LEGENDA},{fonte},{cor_ass},&H00000000,&H00000000,1,1,0,0,2,80,80,{margem_v}",
        "", "[Events]", "Format: Layer, Start, End, Style, Text",
    ]
    deslocamento = 0.0
    for b in batidas:
        for frase in b["frases"]:
            for ini, fim, texto in pedacos_de_legenda(frase, PALAVRAS_POR_PEDACO[proporcao]):
                linhas.append(f"Dialogue: 0,{_ts(deslocamento + ini)},{_ts(deslocamento + fim)},L,{texto}")
        deslocamento += b["duracao"]
    return "\n".join(linhas) + "\n"


def _ajustar_clipe(clipe: Path, alvo: float, proporcao: str, destino: Path) -> None:
    """Deixa o clipe com exatamente `alvo` segundos (desacelera até o limite e congela o resto)."""
    largura, altura = RESOLUCAO[proporcao]
    original = _duracao(clipe)
    fator = min(max(alvo / original, 1.0), DESACELERACAO_MAXIMA)
    filtro = (
        f"setpts={fator:.4f}*PTS,fps={FPS},scale={largura}:{altura}:force_original_aspect_ratio=decrease,"
        f"pad={largura}:{altura}:(ow-iw)/2:(oh-ih)/2,tpad=stop_mode=clone:stop_duration={alvo:.3f},"
        f"trim=duration={alvo:.3f},setsar=1"
    )
    _rodar(["ffmpeg", "-y", "-loglevel", "error", "-i", str(clipe), "-vf", filtro, "-an",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-pix_fmt", "yuv420p", str(destino)])


def montar(narracao: Path, clipes: Path, proporcao: str, saida: Path, ids: list[str] | None,
           nome_paleta: str = paleta_s1.PALETA_PADRAO) -> Path:
    tempos = json.loads((narracao / "tempos.json").read_text(encoding="utf-8"))
    por_id = {b["id"]: b for b in tempos["batidas"]}
    escolhidas = [por_id[i] for i in ids] if ids else tempos["batidas"]
    faltando = [b["id"] for b in escolhidas if not (clipes / f"{b['id']}-{proporcao}.mp4").exists()]
    if faltando:
        raise FileNotFoundError(f"clipes ausentes em {clipes}: {faltando}")

    saida.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        lista_v, lista_a = [], []
        for n, b in enumerate(escolhidas):
            parte = tmp_dir / f"v{n:02d}.mp4"
            _ajustar_clipe(clipes / f"{b['id']}-{proporcao}.mp4", b["duracao"], proporcao, parte)
            lista_v.append(f"file '{parte}'")
            lista_a.append(f"file '{narracao / b['wav']}'")
        (tmp_dir / "v.txt").write_text("\n".join(lista_v) + "\n")
        (tmp_dir / "a.txt").write_text("\n".join(lista_a) + "\n")
        legenda = saida.with_suffix(".ass")
        legenda.write_text(gerar_ass(escolhidas, proporcao, paleta_s1.cor_ass(nome_paleta, "legenda")), encoding="utf-8")
        _rodar([
            "ffmpeg", "-y", "-loglevel", "error",
            "-f", "concat", "-safe", "0", "-i", str(tmp_dir / "v.txt"),
            "-f", "concat", "-safe", "0", "-i", str(tmp_dir / "a.txt"),
            "-vf", f"subtitles={legenda}", "-map", "0:v", "-map", "1:a",
            "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "160k", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11",
            "-shortest", "-movflags", "+faststart", str(saida),
        ])
    return saida


def _paleta_do_tempos(narracao: Path) -> str:
    """Campo `paleta` do tempos.json (se o narrar.py o copiou), senão a padrão; nome inválido falha."""
    caminho = narracao / "tempos.json"
    nome = paleta_s1.PALETA_PADRAO
    if caminho.exists():
        nome = json.loads(caminho.read_text(encoding="utf-8")).get("paleta") or nome
    paleta_s1.paleta(nome)
    return nome


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--narracao", type=Path, required=True)
    ap.add_argument("--clipes", type=Path, required=True)
    ap.add_argument("--proporcao", choices=sorted(RESOLUCAO), required=True)
    ap.add_argument("--saida", type=Path, required=True)
    ap.add_argument("--batidas", help="ids separados por vírgula (padrão: todas, na ordem do roteiro)")
    ap.add_argument("--paleta", choices=paleta_s1.nomes(),
                    help="paleta S1 do vídeo (cor da legenda); padrão: campo `paleta` do tempos.json, senão 'papel'")
    args = ap.parse_args()
    nome_paleta = args.paleta or _paleta_do_tempos(args.narracao)
    ids = [i.strip() for i in args.batidas.split(",")] if args.batidas else None
    saida = montar(args.narracao, args.clipes, args.proporcao, args.saida, ids, nome_paleta)
    print(f"{saida} ({_duracao(saida):.1f} s)", file=sys.stderr)


if __name__ == "__main__":
    main()
