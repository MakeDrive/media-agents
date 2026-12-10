"""Gera a narração de um vídeo por voz sintética local (Kokoro-82M, pesos Apache-2.0).

Fluxo de dados:
    roteiros/narracao/<video>.json  ──►  narrar.py  ──►  <saida>/<batida>.wav (uma por batida)
                                                     └─►  <saida>/tempos.json  (duração de cada batida e
                                                                                início/fim de cada frase)

- Entrada: o JSON de narração do vídeo (`batidas[]` com `id`, `texto` = legenda e, opcional, `fala` =
  grafia para a voz, com números por extenso). `texto` e `fala` têm o mesmo número de frases, para a
  legenda de cada frase cair exatamente no tempo da fala correspondente.
- Cada frase é sintetizada separadamente e as frases são unidas com pausa curta; por isso o tempo de cada
  frase é exato (não estimado), e o `montar_video.py` usa esses tempos para a legenda queimada.
- O modelo (`kokoro-v1.0.onnx` e `voices-v1.0.bin`, ~350 MB) NÃO fica no repositório: o caminho vem de
  `--modelo` (pasta com os dois arquivos). Pacotes: `kokoro-onnx` e `soundfile`.

Regras: D-20261210-2005-y (ninguém aparece nem fala; voz sintética), D-20261210-2012-a (voz `am_michael`),
RN-MID-05 (voz com licença comercial: Apache-2.0), RN-MID-13 (áudio só em inglês).

Uso:
    python scripts/narrar.py roteiros/narracao/002.json --modelo /caminho/kokoro --saida /tmp/narr-002
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

# Pausas defensivas em segundos: curtas o bastante para ritmo de explicação, longas para respirar.
PAUSA_ENTRE_FRASES_S = 0.28
CAUDA_DA_BATIDA_S = 0.45
VELOCIDADE_PADRAO = 1.0

_FIM_DE_FRASE = re.compile(r'(?<=[.!?])["”]?\s+(?=["“]?[A-Z0-9])')


def dividir_frases(texto: str) -> list[str]:
    """Divide um parágrafo em frases pelo ponto final, interrogação ou exclamação seguidos de maiúscula."""
    partes = [p.strip() for p in _FIM_DE_FRASE.split(texto.strip())]
    return [p for p in partes if p]


def _pares_de_frases(batida: dict) -> list[tuple[str, str]]:
    """Casa frase da legenda com frase falada; falha explícita se a contagem divergir (RO-06)."""
    legenda = dividir_frases(batida["texto"])
    fala = dividir_frases(batida.get("fala") or batida["texto"])
    if len(legenda) != len(fala):
        raise ValueError(
            f"batida {batida['id']}: {len(legenda)} frases na legenda e {len(fala)} na fala; "
            "ajuste o JSON para terem a mesma divisão"
        )
    return list(zip(legenda, fala))


def narrar(roteiro: Path, modelo: Path, saida: Path, velocidade: float = VELOCIDADE_PADRAO) -> dict:
    """Sintetiza todas as batidas e devolve o dicionário gravado em `tempos.json`."""
    from kokoro_onnx import Kokoro  # import tardio: só quem narra precisa do pacote

    dados = json.loads(roteiro.read_text(encoding="utf-8"))
    voz = dados.get("voz", "am_michael")
    kokoro = Kokoro(str(modelo / "kokoro-v1.0.onnx"), str(modelo / "voices-v1.0.bin"))
    saida.mkdir(parents=True, exist_ok=True)

    tempos = {"video": dados["video"], "voz": voz, "batidas": []}
    for batida in dados["batidas"]:
        blocos, frases, cursor, taxa = [], [], 0.0, None
        for legenda, fala in _pares_de_frases(batida):
            audio, taxa = kokoro.create(fala, voice=voz, speed=velocidade, lang="en-us")
            dur = len(audio) / taxa
            frases.append({"texto": legenda, "inicio": round(cursor, 3), "fim": round(cursor + dur, 3)})
            blocos += [audio, np.zeros(int(PAUSA_ENTRE_FRASES_S * taxa), dtype=audio.dtype)]
            cursor += dur + PAUSA_ENTRE_FRASES_S
        blocos[-1] = np.zeros(int(CAUDA_DA_BATIDA_S * taxa), dtype=blocos[0].dtype)
        audio_batida = np.concatenate(blocos)
        arquivo = saida / f"{batida['id']}.wav"
        sf.write(arquivo, audio_batida, taxa)
        duracao = round(len(audio_batida) / taxa, 3)
        tempos["batidas"].append({"id": batida["id"], "wav": arquivo.name, "duracao": duracao, "frases": frases})
        print(f"{batida['id']}: {duracao:.1f} s, {len(frases)} frases", file=sys.stderr)

    (saida / "tempos.json").write_text(json.dumps(tempos, ensure_ascii=False, indent=2), encoding="utf-8")
    return tempos


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("roteiro", type=Path)
    ap.add_argument("--modelo", type=Path, required=True, help="pasta com kokoro-v1.0.onnx e voices-v1.0.bin")
    ap.add_argument("--saida", type=Path, required=True)
    ap.add_argument("--velocidade", type=float, default=VELOCIDADE_PADRAO)
    args = ap.parse_args()
    tempos = narrar(args.roteiro, args.modelo, args.saida, args.velocidade)
    total = sum(b["duracao"] for b in tempos["batidas"])
    print(f"total: {total:.1f} s em {len(tempos['batidas'])} batidas -> {args.saida}", file=sys.stderr)


if __name__ == "__main__":
    main()
