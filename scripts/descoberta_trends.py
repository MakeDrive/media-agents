"""Coleta o feed público "Trending now" do Google Trends e grava o instantâneo do dia.

Fluxo de dados: GET https://trends.google.com/trending/rss?geo=<PAÍS> (um por país de
público-alvo) -> parse do RSS -> JSON em `pesquisas/trends/AAAA-MM-DD.json` (termo, tráfego
aproximado, manchete e fonte). Alimenta o Registro de evidência do Discovery (RN-MID-17):
é SINAL de tema do dia (Pilar 1), não prova de demanda do canal.

Limites conhecidos (medidos em 2026-12-10): o feed devolve só 10 itens por país, o
parâmetro `category` é ignorado (não filtra tecnologia) e a API de série histórica
(`/trends/api/explore`, usada para comparar termos e para `property=youtube`) respondeu
429 deste ambiente; por isso o filtro de tecnologia é feito aqui por palavras-chave.

Uso: python scripts/descoberta_trends.py [--paises US,GB,CA,AU,IN] [--saida pesquisas/trends]
"""
from __future__ import annotations

import argparse
import json
import sys
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

URL = "https://trends.google.com/trending/rss?geo={geo}"
NS = {"ht": "https://trends.google.com/trending/rss"}
PAISES_PADRAO = ("US", "GB", "CA", "AU", "IN")  # RN-MID-13: público internacional em inglês
TIMEOUT_S = 20  # código defensivo: nunca travar a rotina diária
MAX_BYTES = 2_000_000
# Palavras que marcam tema de tecnologia, IA e internet (Pilar 1 e incidentes do Pilar 2).
PALAVRAS_TECH = (
    "ai", "openai", "nvidia", "chatgpt", "claude", "gemini", "google", "apple", "microsoft",
    "meta", "tesla", "spacex", "amazon", "aws", "cloud", "outage", "down", "hack", "breach",
    "leak", "cyber", "ransomware", "software", "chip", "iphone", "android", "app", "data",
    "crypto", "bitcoin", "stock", "tech", "robot", "model", "server", "bug", "update",
)


def _buscar(geo: str) -> bytes:
    """Baixa o RSS de um país com timeout e teto de tamanho."""
    req = urllib.request.Request(URL.format(geo=geo), headers={"User-Agent": "media-agents/0.1"})
    with urllib.request.urlopen(req, timeout=TIMEOUT_S) as resp:  # noqa: S310 (URL fixa https)
        return resp.read(MAX_BYTES)


def _itens(xml_bytes: bytes) -> list[dict[str, str]]:
    """Extrai termo, tráfego e primeira manchete de cada item do RSS."""
    raiz = ET.fromstring(xml_bytes)
    saida: list[dict[str, str]] = []
    for it in raiz.findall(".//item"):
        noticia = it.find("ht:news_item", NS)
        saida.append({
            "termo": (it.findtext("title") or "").strip(),
            "trafego": (it.findtext("ht:approx_traffic", namespaces=NS) or "").strip(),
            "manchete": (noticia.findtext("ht:news_item_title", namespaces=NS) if noticia is not None else "") or "",
            "fonte": (noticia.findtext("ht:news_item_source", namespaces=NS) if noticia is not None else "") or "",
            "url": (noticia.findtext("ht:news_item_url", namespaces=NS) if noticia is not None else "") or "",
        })
    return saida


def eh_tech(item: dict[str, str]) -> bool:
    """True se o termo ou a manchete tem palavra de tecnologia (palavra inteira, minúscula)."""
    texto = f"{item['termo']} {item['manchete']}".lower()
    palavras = set(texto.replace("'", " ").replace("-", " ").split())
    return any(p in palavras for p in PALAVRAS_TECH)


def coletar(paises: tuple[str, ...]) -> dict[str, object]:
    """Coleta todos os países; falha de um país não derruba os demais (falha explícita no campo erro)."""
    por_pais: dict[str, object] = {}
    for geo in paises:
        try:
            itens = _itens(_buscar(geo))
            por_pais[geo] = {"itens": itens, "tech": [i for i in itens if eh_tech(i)]}
        except Exception as exc:  # noqa: BLE001  # RO-06: erro registrado, não engolido
            por_pais[geo] = {"erro": f"{type(exc).__name__}: {exc}"}
    return {"coletado_em": datetime.now(timezone.utc).isoformat(timespec="seconds"), "fonte": URL, "paises": por_pais}


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--paises", default=",".join(PAISES_PADRAO))
    ap.add_argument("--saida", default="pesquisas/trends")
    args = ap.parse_args(argv)
    paises = tuple(p.strip().upper() for p in args.paises.split(",") if p.strip())
    dados = coletar(paises)
    destino = Path(args.saida)
    destino.mkdir(parents=True, exist_ok=True)
    arquivo = destino / f"{datetime.now(timezone.utc):%Y-%m-%d}.json"
    arquivo.write_text(json.dumps(dados, ensure_ascii=False, indent=2), encoding="utf-8")
    erros = [g for g, v in dados["paises"].items() if "erro" in v]  # type: ignore[union-attr]
    print(f"gravado {arquivo} ({len(paises) - len(erros)}/{len(paises)} países)")
    return 1 if len(erros) == len(paises) else 0


if __name__ == "__main__":
    sys.exit(main())
