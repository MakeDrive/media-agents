"""Renderiza os "cartões de fonte" do S1 (D-20261210-2105-e; exceção de comentário da RN-MID-05).

O que faz: para cada cartão, compõe quadro a quadro (30 fps) um fundo calmo do esquema técnico
(papel técnico, levemente desfocado) com, por cima, o recorte da fonte primária numa moldura de documento
(cantos arredondados, sombra suave, barra de cima com a origem), que entra deslizando, se
aproxima devagar (Ken Burns) e recebe um marca-texto amarelo varrendo o trecho citado no momento
em que a narração o lê.

Fluxo de dados:
  capturas/<id>.png + capturas/<id>.json (captura.mjs: recorte e caixas de cada linha destacada)
  + tempos.json do vídeo (batidas[].id/duracao, batidas[].frases[].texto/inicio/fim)
      -> duração = ceil(duracao * 30) quadros; início/fim de cada destaque = posição das
         palavras-chave (cartoes.json: destaques[].narracao) dentro das frases, por proporção de
         caracteres
  + fundo/esquema-calmo-<paleta>-<aspecto>.mp4 (9 s saudáveis do 02-context do esquema-tecnico-002,
    renderizado na mesma paleta do cartão)
      -> ffmpeg: câmera lenta com mistura de quadros, desfoque leve -> rgb24
  + paleta S1 do vídeo (scripts/paleta_s1.py <- ../s1-paleta/paleta.js; `--paleta` ou o campo `paleta`
    de roteiros/narracao/<vídeo>.json): papel, sombra, barra, texto da barra, marca-texto
  -> composição em numpy/Pillow (moldura + marca-texto + transformação afim por quadro)
  -> ffmpeg H.264 yuv420p +faststart sem áudio -> out/<id>-<9x16|16x9>.mp4

Uso:
  python3 renderiza.py --tempos 002=/caminho/narr-002/tempos.json --tempos 003=/caminho/narr-003/tempos.json
  opções: --so <id>, --aspecto 9x16|16x9, --stills 2,8,14 --stills-dir DIR (só PNGs soltos), --guias,
          --paleta papel|grafite|planta|kraft (força uma paleta para todos os cartões)
Os 18% de baixo do quadro ficam livres para a legenda queimada (FRACAO_LEGENDA).
"""

from __future__ import annotations

import argparse
import json
import math
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

RAIZ = Path(__file__).resolve().parent
# Cores: scripts/paleta_s1.py lê a fonte única experimentos/estilos/s1-paleta/paleta.js (DRY; antes havia
# um parser próprio aqui). D-20261210-2122-f (sem brilho) e D-20261210-2215-g (uma paleta por vídeo).
sys.path.insert(0, str(RAIZ.parents[2] / "scripts"))
import paleta_s1  # noqa: E402  (depende do sys.path acima)

# Fundo: trecho saudável (0,2-9,2 s) do 02-context do esquema-tecnico-002 renderizado NA MESMA paleta do
# cartão, copiado para fundo/esquema-calmo-<paleta>-<aspecto>.mp4 (ver README).
FUNDO_DIR = RAIZ / "fundo"
FUNDO_DURACAO = 9.0
FUNDO_BRILHO = 0.94  # papel quase sem escurecer: o "papel técnico" continua claro (D-20261210-2122-f)
FUNDO_DESFOQUE = 4  # sigma do gblur (px): recua o diagrama sem virar borrão
FPS = 30
FRACAO_LEGENDA = 0.18  # faixa de baixo reservada à legenda queimada
ASPECTOS = {"9x16": (1080, 1920), "16x9": (1920, 1080)}
CRF = 18

# Moldura do cartão (medidas em px de tela na escala de "caber").
BARRA_ALTURA = 58
RAIO = 22
MARGEM_INTERNA = 26
SOMBRA_DESFOQUE = 28
SOMBRA_DESLOC = 18
FONTE_BARRA = 25
FONTES = ["/usr/share/fonts/opentype/inter/Inter-Medium.otf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]

BORDA_MARCA = 14  # px de suavização da ponta que avança
DURACAO_MIN_VARREDURA = 0.9

# Câmera.
EM_LEITURA_9X16 = 38  # tamanho do texto (px) no zoom de leitura do 9:16: legível no celular
LARGURA_CABER = {"9x16": 1000, "16x9": 1560}
EMPURRAO_16X9 = 1.07  # aproximação total do Ken Burns no 16:9
TAU_CAMERA = 0.3  # s, por estágio (3 estágios em cascata: partida e chegada suaves)
ENTRADA_DUR = 1.0
ZONA_MORTA = 0.22  # metade da zona morta, em fração da largura visível
ENTRADA_DESLOC = 70


def ease_out_cubic(x: float) -> float:
    x = min(max(x, 0.0), 1.0)
    return 1 - (1 - x) ** 3


def ease_in_out(x: float) -> float:
    x = min(max(x, 0.0), 1.0)
    return x * x * (3 - 2 * x)


@dataclass
class Destaque:
    linhas: list[list[float]]  # caixas em px do recorte
    t0: float
    t1: float


def tempo_da_palavra(frases: list[dict], chave: str, depois: float, fim: bool) -> float | None:
    """Instante estimado em que a narração diz `chave` (proporção de caracteres dentro da frase)."""
    for f in frases:
        if f["fim"] < depois:
            continue
        i = f["texto"].lower().find(chave.lower())
        if i < 0:
            continue
        pos = (i + len(chave)) if fim else i
        return f["inicio"] + (f["fim"] - f["inicio"]) * pos / max(1, len(f["texto"]))
    return None


def tempos_dos_destaques(meta: dict, frases: list[dict], duracao: float) -> list[Destaque]:
    out: list[Destaque] = []
    depois = 0.0
    for k, d in enumerate(meta["destaques"]):
        de, ate = d["narracao"]
        t0 = tempo_da_palavra(frases, de, depois, fim=False)
        t1 = tempo_da_palavra(frases, ate, t0 if t0 is not None else depois, fim=True)
        if t0 is None or t1 is None:
            # Falha explícita no log, mas o cartão sai: posição proporcional na duração.
            print(f"  aviso: narração sem '{de}'/'{ate}'; destaque {k} vai por proporção", file=sys.stderr)
            t0 = duracao * (0.25 + 0.3 * k)
            t1 = t0 + 2.5
        t1 = max(t1, t0 + DURACAO_MIN_VARREDURA)
        out.append(Destaque(d["linhas"], t0, t1))
        depois = t1
    return out


def fonte(tamanho: int) -> ImageFont.FreeTypeFont:
    for f in FONTES:
        if Path(f).exists():
            return ImageFont.truetype(f, tamanho)
    return ImageFont.load_default()


@dataclass(frozen=True)
class CoresCartao:
    """Cores da moldura e do marca-texto, todas da paleta S1 escolhida (nenhum literal aqui)."""

    papel: tuple[int, int, int]
    sombra: tuple[int, int, int]
    sombra_opacidade: float
    barra: tuple[int, int, int]
    texto_barra: tuple[int, int, int]
    linha_barra: tuple[int, int, int]
    pontos: tuple[int, int, int]  # três pontos neutros (sem semáforo colorido)
    marca: np.ndarray  # marca-texto (0..1), aplicado por multiplicação: o texto preto continua preto
    forca_marca: float

    @classmethod
    def da_paleta(cls, nome: str) -> "CoresCartao":
        c = lambda chave: paleta_s1.cor(nome, chave)  # noqa: E731
        return cls(
            papel=c("paper")[:3], sombra=c("paperShadow")[:3], sombra_opacidade=c("paperShadow")[3],
            barra=c("frameBar")[:3], texto_barra=c("frameText")[:3], linha_barra=c("hatch")[:3], pontos=c("off")[:3],
            marca=np.array(c("highlight")[:3], dtype=np.float32) / 255.0, forca_marca=c("highlight")[3],
        )


class Cartao:
    """Moldura + recorte numa resolução-base (a maior escala usada), com sombra à volta."""

    def __init__(self, recorte: Image.Image, origem: str, escala_caber: float, escala_max: float, cores: CoresCartao):
        self.cores = cores
        self.base = escala_max  # px de tela por px do recorte na resolução-base
        u = 1.0 / escala_caber  # 1 px de tela (na escala de caber) em px do recorte
        f = self.base  # px do recorte -> px da base
        cw, ch = recorte.size
        pad = MARGEM_INTERNA * u
        barra = BARRA_ALTURA * u
        self.margem = (SOMBRA_DESFOQUE * 2 + SOMBRA_DESLOC) * u
        largura = cw + 2 * pad
        altura = ch + barra + pad
        self.ret = (self.margem, self.margem, self.margem + largura, self.margem + altura)  # em px do recorte
        self.conteudo_xy = (self.margem + pad, self.margem + barra)
        total = (round((largura + 2 * self.margem) * f), round((altura + 2 * self.margem) * f))

        # Sombra suave
        sombra = Image.new("L", total, 0)
        ds = ImageDraw.Draw(sombra)
        x0, y0, x1, y1 = (v * f for v in self.ret)
        dy = SOMBRA_DESLOC * u * f
        ds.rounded_rectangle((x0, y0 + dy, x1, y1 + dy), RAIO * u * f, fill=int(255 * cores.sombra_opacidade))
        sombra = sombra.filter(ImageFilter.GaussianBlur(SOMBRA_DESFOQUE * u * f))
        img = Image.new("RGBA", total, cores.sombra + (0,))
        img.putalpha(sombra)

        # Corpo branco com cantos arredondados, barra de cima e o recorte
        corpo = Image.new("RGBA", total, (0, 0, 0, 0))
        dc = ImageDraw.Draw(corpo)
        dc.rounded_rectangle((x0, y0, x1, y1), RAIO * u * f, fill=cores.papel + (255,))
        yb = y0 + barra * f
        dc.rounded_rectangle((x0, y0, x1, yb + RAIO * u * f), RAIO * u * f, fill=cores.barra + (255,))
        dc.rectangle((x0, yb, x1, yb + RAIO * u * f), fill=cores.papel + (255,))
        dc.line((x0, yb, x1, yb), fill=cores.linha_barra + (255,), width=max(1, round(1.5 * u * f)))
        r = 7 * u * f
        for i in range(3):
            cx = x0 + (24 + i * 24) * u * f
            cy = y0 + barra * f / 2
            dc.ellipse((cx - r, cy - r, cx + r, cy + r), fill=cores.pontos + (255,))
        ft = fonte(round(FONTE_BARRA * u * f))
        tw = dc.textlength(origem, font=ft)
        # Origem centrada na barra: continua à vista quando o 9:16 aproxima e corta as laterais.
        dc.text(((x0 + x1) / 2 - tw / 2, y0 + barra * f / 2), origem, font=ft, fill=cores.texto_barra + (255,), anchor="lm")
        rec = recorte.convert("RGB").resize((round(cw * f), round(ch * f)), Image.LANCZOS)
        corpo.paste(rec, (round(self.conteudo_xy[0] * f), round(self.conteudo_xy[1] * f)))
        img = Image.alpha_composite(img, corpo)
        self.img = np.asarray(img).astype(np.float32)
        self.largura_total, self.altura_total = (v / f for v in total)  # em px do recorte

    def com_marca(self, destaques: list[Destaque], t: float, em: float) -> Image.Image:
        """Cópia do cartão com o marca-texto até onde a varredura chegou no instante t."""
        arr = self.img
        copia = None
        f = self.base
        for d in destaques:
            if t <= d.t0:
                continue
            larg = [ln[2] - ln[0] for ln in d.linhas]
            total = sum(larg)
            lin = min(1.0, (t - d.t0) / (d.t1 - d.t0))
            p = 0.75 * lin + 0.25 * ease_in_out(lin)  # ritmo quase constante, pontas suaves
            alcance = p * total
            for ln, w in zip(d.linhas, larg):
                if alcance <= 0:
                    break
                cabeca = min(alcance, w)
                alcance -= w
                if copia is None:
                    copia = arr.copy()
                self._pinta_linha(copia, ln, cabeca, em, f)
        return Image.fromarray(np.clip(copia if copia is not None else arr, 0, 255).astype(np.uint8), "RGBA")

    def _pinta_linha(self, arr: np.ndarray, ln: list[float], cabeca: float, em: float, f: float) -> None:
        ox, oy = self.conteudo_xy
        h = ln[3] - ln[1]
        ext = 0.18 * em  # o marca-texto passa um pouco das pontas da linha
        x0 = (ox + ln[0] - ext) * f
        xc = (ox + ln[0] + cabeca + ext * (cabeca / max(1.0, ln[2] - ln[0]))) * f
        y0 = (oy + ln[1] + 0.06 * h) * f
        y1 = (oy + ln[3] - 0.02 * h) * f
        ix0, iy0, ix1, iy1 = int(x0), int(y0), int(math.ceil(xc)) + 1, int(math.ceil(y1)) + 1
        if ix1 <= ix0 or iy1 <= iy0:
            return
        xs = np.arange(ix0, ix1, dtype=np.float32) + 0.5
        ys = np.arange(iy0, iy1, dtype=np.float32) + 0.5
        borda = BORDA_MARCA  # px da base ~ px de tela no zoom máximo
        mx = np.clip((xc - xs) / max(borda, 1.0), 0, 1) * np.clip((xs - x0) / max(borda * 0.5, 1.0), 0, 1)
        my = np.clip((ys - y0) / 2.0, 0, 1) * np.clip((y1 - ys) / 2.0, 0, 1)
        a = (my[:, None] * mx[None, :]) * self.cores.forca_marca
        reg = arr[iy0:iy1, ix0:ix1, :3]
        reg *= 1 - a[..., None] * (1 - self.cores.marca[None, None, :])


def suaviza(valores: np.ndarray) -> np.ndarray:
    """Três médias exponenciais em cascata (por quadro): movimento sem tranco nem tremor."""
    a = 1 - math.exp(-1 / (TAU_CAMERA * FPS))
    out = valores.copy()
    for _ in range(3):
        acc = out[0].copy()
        for i in range(len(out)):
            acc = acc + (out[i] - acc) * a
            out[i] = acc
    return out


def camera(aspecto: str, cartao: Cartao, destaques: list[Destaque], n: int, k_caber: float, k_ler: float, final: str):
    """Escala (px de tela por px do recorte) e ponto focal (px do recorte) por quadro."""
    W, H = ASPECTOS[aspecto]
    ox, oy = cartao.conteudo_xy
    cx_cartao = cartao.margem + (cartao.ret[2] - cartao.ret[0]) / 2
    cy_cartao = cartao.margem + (cartao.ret[3] - cartao.ret[1]) / 2
    xs_todos = [v for d in destaques for ln in d.linhas for v in (ln[0], ln[2])]
    ys_todos = [v for d in destaques for ln in d.linhas for v in (ln[1], ln[3])]
    cx_marca = ox + (min(xs_todos) + max(xs_todos)) / 2  # deriva do Ken Burns no 16:9
    cy_marca = oy + (min(ys_todos) + max(ys_todos)) / 2
    alvo = np.zeros((n, 3), dtype=np.float64)
    cam_x: float | None = None
    t_zoom = max(1.3, destaques[0].t0 - 1.0)
    for i in range(n):
        t = i / FPS
        if aspecto == "16x9":
            # Ken Burns contínuo, deriva leve do centro do cartão para o trecho destacado.
            p = ease_in_out(t / (n / FPS))
            k = k_caber * (1 + (EMPURRAO_16X9 - 1) * p)
            alvo[i] = (k, cx_cartao + (cx_marca - cx_cartao) * 0.5 * p, cy_cartao + (cy_marca - cy_cartao) * 0.5 * p)
            continue
        if t < t_zoom:
            alvo[i] = (k_caber, cx_cartao, cy_cartao)
            continue
        # 9:16 em zoom de leitura: a câmera só anda quando a ponta do marca-texto sai da zona
        # morta central (44% da largura visível); a suavização transforma cada ajuste num movimento
        # lento e a quebra de linha numa volta suave, como quem lê.
        atual = next((d for d in destaques if t < d.t1 + 0.4), None)
        if atual is None and final == "inteiro":
            # Recua para o cartão inteiro, com todo o trecho já marcado à vista.
            alvo[i] = (k_caber * 1.04, cx_cartao, cy_cartao)
            continue
        k = k_ler
        if atual is None:
            # Fica onde a leitura terminou, com um empurrão lento de Ken Burns.
            k = k_ler * (1 + 0.035 * ease_in_out((t - destaques[-1].t1 - 0.4) / 4.0))
        ln, cab = linha_da_cabeca(atual or destaques[-1], t)
        hx, fy = ox + ln[0] + cab, oy + (ln[1] + ln[3]) / 2
        zona = ZONA_MORTA * (W / k)
        if cam_x is None:
            cam_x = hx + zona
        elif hx > cam_x + zona:
            cam_x = hx - zona
        elif hx < cam_x - zona:
            cam_x = hx + zona
        meia = (W / 2) / k
        esq, dir_ = cartao.ret[0] + meia, cartao.ret[2] - meia
        cam_x = cx_cartao if esq >= dir_ else min(max(cam_x, esq), dir_)
        alvo[i] = (k, cam_x, fy)
    if aspecto == "16x9":
        return alvo  # já suave por construção
    return suaviza(alvo)


def linha_da_cabeca(d: Destaque, t: float) -> tuple[list[float], float]:
    larg = [ln[2] - ln[0] for ln in d.linhas]
    lin = min(1.0, max(0.0, (t - d.t0) / (d.t1 - d.t0)))
    alcance = (0.75 * lin + 0.25 * ease_in_out(lin)) * sum(larg)
    for ln, w in zip(d.linhas, larg):
        if alcance <= w:
            return ln, alcance
        alcance -= w
    return d.linhas[-1], larg[-1]


def le_fundo(aspecto: str, duracao: float, quadros: int, nome_paleta: str) -> subprocess.Popen:
    W, H = ASPECTOS[aspecto]
    fonte_mp4 = FUNDO_DIR / f"esquema-calmo-{nome_paleta}-{aspecto}.mp4"
    if not fonte_mp4.exists():
        raise FileNotFoundError(f"fundo ausente: {fonte_mp4}")
    lento = max(1.0, (duracao + 0.5) / FUNDO_DURACAO)  # câmera lenta só se a narração for maior que a janela
    g = FUNDO_BRILHO
    vf = (
        f"setpts=(PTS-STARTPTS)*{lento:.4f},"
        f"framerate=fps={FPS},gblur=sigma={FUNDO_DESFOQUE},"
        f"colorchannelmixer=rr={g}:gg={g}:bb={g},scale={W}:{H},format=rgb24"
    )
    cmd = ["ffmpeg", "-loglevel", "error", "-i", str(fonte_mp4), "-vf", vf, "-frames:v", str(quadros), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
    return subprocess.Popen(cmd, stdout=subprocess.PIPE)


def compoe(fundo: np.ndarray, cartao_img: Image.Image, cartao: Cartao, k: float, fx: float, fy: float,
           foco_tela: tuple[float, float], alfa: float, dy: float) -> np.ndarray:
    """Cola o cartão transformado (escala k, ponto focal fx,fy -> foco_tela) sobre o fundo."""
    H, W = fundo.shape[:2]
    s = k / cartao.base  # px de tela por px da base
    # tela = foco + k*(p - F)  =>  p_base = (tela - foco)/s + F*base
    bx = fx * cartao.base - foco_tela[0] / s
    by = fy * cartao.base - (foco_tela[1] + dy) / s
    # caixa do cartão na tela, para transformar só o necessário
    tx0 = max(0, int(math.floor(-bx * s)))
    ty0 = max(0, int(math.floor(-by * s)))
    tx1 = min(W, int(math.ceil((cartao_img.width - bx) * s)))
    ty1 = min(H, int(math.ceil((cartao_img.height - by) * s)))
    if tx1 <= tx0 or ty1 <= ty0:
        return fundo
    w, h = tx1 - tx0, ty1 - ty0
    inv = 1 / s
    camada = cartao_img.transform((w, h), Image.AFFINE, (inv, 0, bx + tx0 * inv, 0, inv, by + ty0 * inv), resample=Image.BICUBIC)
    c = np.asarray(camada).astype(np.float32)
    a = c[..., 3:4] / 255.0 * alfa
    reg = fundo[ty0:ty1, tx0:tx1].astype(np.float32)
    fundo[ty0:ty1, tx0:tx1] = (reg * (1 - a) + c[..., :3] * a + 0.5).astype(np.uint8)
    return fundo


def guias(fr: np.ndarray) -> None:
    H = fr.shape[0]
    y = int(H * (1 - FRACAO_LEGENDA))
    fr[y:y + 3] = (255, 0, 255)


def renderiza(card_id: str, aspecto: str, tempos: dict, stills: list[float] | None, stills_dir: Path | None, com_guias: bool,
              final: str = "cabeca", nome_paleta: str = paleta_s1.PALETA_PADRAO) -> None:
    meta = json.loads((RAIZ / "capturas" / f"{card_id}.json").read_text())
    batida = next((b for b in tempos["batidas"] if b["id"] == card_id), None)
    if batida is None:
        raise KeyError(f"{card_id}: batida ausente no tempos.json")
    duracao = float(batida["duracao"])
    n = math.ceil(duracao * FPS)
    destaques = tempos_dos_destaques(meta, batida["frases"], duracao)
    em = float(np.median([ln[3] - ln[1] for d in destaques for ln in d.linhas])) / 1.2  # tamanho da letra (px do recorte)
    W, H = ASPECTOS[aspecto]
    util_h = H * (1 - FRACAO_LEGENDA)
    recorte = Image.open(RAIZ / "capturas" / f"{card_id}.png")
    # Escala de caber: margens e barra têm tamanho fixo em px de tela.
    k_caber = min((LARGURA_CABER[aspecto] - 2 * MARGEM_INTERNA) / recorte.width,
                  (util_h * 0.8 - BARRA_ALTURA - MARGEM_INTERNA) / recorte.height)
    k_ler = max(k_caber, EM_LEITURA_9X16 / em) if aspecto == "9x16" else k_caber * EMPURRAO_16X9
    cartao = Cartao(recorte, meta["origem"], k_caber, max(k_ler * 1.035, k_caber * EMPURRAO_16X9), CoresCartao.da_paleta(nome_paleta))
    cam = camera(aspecto, cartao, destaques, n, k_caber, k_ler, final)
    foco = (W / 2, util_h * (0.47 if aspecto == "9x16" else 0.5))

    fundo_proc = le_fundo(aspecto, duracao, n, nome_paleta)
    frame_bytes = W * H * 3
    ultimo = None
    alvo_stills = {round(s * FPS) for s in stills} if stills else None
    enc = None
    destino = RAIZ / "out" / f"{card_id}-{aspecto}.mp4"
    if alvo_stills is None:
        destino.parent.mkdir(exist_ok=True)
        enc = subprocess.Popen(
            ["ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
             "-c:v", "libx264", "-preset", "medium", "-crf", str(CRF), "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", str(destino)],
            stdin=subprocess.PIPE,
        )
    for i in range(n):
        buf = fundo_proc.stdout.read(frame_bytes)
        if len(buf) == frame_bytes:
            ultimo = buf
        elif ultimo is None:
            raise RuntimeError("fundo sem quadros")
        if alvo_stills is not None and i not in alvo_stills:
            continue
        t = i / FPS
        fr = np.frombuffer(ultimo, dtype=np.uint8).reshape(H, W, 3).copy()
        e = ease_out_cubic((t - 0.1) / ENTRADA_DUR)
        img = cartao.com_marca(destaques, t, em)
        k, fx, fy = cam[i]
        fr = compoe(fr, img, cartao, k, fx, fy, foco, alfa=ease_out_cubic((t - 0.1) / (ENTRADA_DUR * 0.8)), dy=ENTRADA_DESLOC * (1 - e))
        if com_guias:
            guias(fr)
        if enc:
            enc.stdin.write(fr.tobytes())
        else:
            Image.fromarray(fr).save(stills_dir / f"{card_id}-{aspecto}-{t:05.2f}.png")
    fundo_proc.stdout.close()
    fundo_proc.wait()
    if enc:
        enc.stdin.close()
        if enc.wait() != 0:
            raise RuntimeError(f"ffmpeg falhou em {destino}")
        print(f"ok {destino.name}: {n} quadros ({n / FPS:.3f} s), destaques " + ", ".join(f"{d.t0:.2f}-{d.t1:.2f}s" for d in destaques))


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--tempos", action="append", required=True, help="video=caminho/tempos.json (ex.: 002=...)")
    ap.add_argument("--so")
    ap.add_argument("--aspecto", choices=list(ASPECTOS))
    ap.add_argument("--stills", help="instantes em segundos, separados por vírgula")
    ap.add_argument("--stills-dir", type=Path)
    ap.add_argument("--guias", action="store_true", help="linha magenta no limite da faixa de legenda")
    ap.add_argument("--paleta", choices=paleta_s1.nomes(),
                    help="paleta S1 para todos os cartões (padrão: campo `paleta` de roteiros/narracao/<vídeo>.json)")
    a = ap.parse_args()
    tempos = {}
    for t in a.tempos:
        video, caminho = t.split("=", 1)
        tempos[video] = json.loads(Path(caminho).read_text())
    cartoes = json.loads((RAIZ / "cartoes.json").read_text())["cartoes"]
    stills = [float(s) for s in a.stills.split(",")] if a.stills else None
    if stills:
        a.stills_dir = a.stills_dir or RAIZ / "stills"
        a.stills_dir.mkdir(parents=True, exist_ok=True)
    falhas = 0
    for c in cartoes:
        if a.so and c["id"] != a.so:
            continue
        if c["video"] not in tempos:
            print(f"pulado {c['id']}: sem --tempos {c['video']}=...", file=sys.stderr)
            continue
        for asp in [a.aspecto] if a.aspecto else list(ASPECTOS):
            try:
                nome_paleta = a.paleta or paleta_s1.paleta_do_video(c["video"])
                renderiza(c["id"], asp, tempos[c["video"]], stills, a.stills_dir, a.guias, c.get("final_9x16", "cabeca"), nome_paleta)
            except (OSError, KeyError, RuntimeError, ValueError) as e:  # falha explícita por cartão; os demais seguem
                falhas += 1
                print(f"FALHA {c['id']} {asp}: {e}", file=sys.stderr)
    return 1 if falhas else 0


if __name__ == "__main__":
    sys.exit(main())
