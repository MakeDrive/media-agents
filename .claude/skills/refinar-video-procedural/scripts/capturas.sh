#!/usr/bin/env bash
# Gera as capturas de avaliação de um vídeo: folha geral (1 quadro/s), quadros em tamanho
# real em instantes-chave e tiras de movimento. Uso: capturas.sh <video.mp4> <pasta-saida>
# Saída: geral.png, chave_<t>.png, movimento_<t>.png. Depende de ffmpeg/ffprobe.
set -euo pipefail
V="${1:?video.mp4}"; O="${2:?pasta-saida}"; mkdir -p "$O"
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$V")
N=$(python3 -c "import math,sys;print(int(math.floor(float(sys.argv[1]))))" "$DUR")
# 1) folha geral: 1 quadro por segundo, 7 colunas
ffmpeg -v error -y -i "$V" -vf "fps=1,scale=180:320,tile=7x$(( (N + 6) / 7 ))" -frames:v 1 "$O/geral.png"
# 2) quadros-chave em tamanho reduzido (540x960) a cada ~N/7 s
for i in 0 1 2 3 4 5 6; do
  T=$(python3 -c "print(round($i*$DUR/7+0.4,2))")
  ffmpeg -v error -y -ss "$T" -i "$V" -frames:v 1 -vf scale=540:960 "$O/chave_${T}.png"
  # 3) tira de movimento: 6 quadros espaçados de 0,2 s a partir de T
  ffmpeg -v error -y -ss "$T" -i "$V" -vf "fps=5,scale=180:320,tile=6x1" -frames:v 1 "$O/movimento_${T}.png"
done
# 4) laço: último e primeiro quadro lado a lado
ffmpeg -v error -y -i "$V" -frames:v 1 -vf scale=270:480 "$O/_ini.png"
ffmpeg -v error -y -sseof -0.05 -i "$V" -frames:v 1 -vf scale=270:480 "$O/_fim.png"
ffmpeg -v error -y -i "$O/_fim.png" -i "$O/_ini.png" -filter_complex hstack=2 "$O/laco_fim_ini.png"
rm -f "$O/_ini.png" "$O/_fim.png"
ls "$O"
