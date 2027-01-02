"""Caras de dado para Dice So Nice: icono blanco sobre el color del símbolo, y su versión pequeña para el chat. Uso: python3 tools/dados.py (necesita Playwright)."""
from pathlib import Path
from playwright.sync_api import sync_playwright
R = Path(__file__).resolve().parents[1]; (R / "assets/dados").mkdir(exist_ok=True)
C = {"abstergo": ("broken-pottery", "#b4141f"), "accion": ("fist", "#6f3494"), "sigilo": ("domino-mask", "#0f6d86"), "ingenio": ("eye-target", "#a94a08"), "social": ("conversation", "#5a6a22"), "credo": ("linked-rings", "#12262f")}
with sync_playwright() as p:
    b = p.chromium.launch(); g = b.new_page(viewport={"width": 256, "height": 256})
    for k, (i, c) in C.items():
        g.set_content(f'<body style="margin:0;background:{c};display:grid;place-items:center;height:256px">{(R / f"assets/iconos/{i}.svg").read_text().replace("<svg ", "<svg style=width:190px;height:190px ", 1)}')
        g.screenshot(path=f"/tmp/{k}.png")
        from PIL import Image; Image.open(f"/tmp/{k}.png").save(R / f"assets/dados/{k}.webp", quality=86); Image.open(f"/tmp/{k}.png").resize((96, 96), Image.LANCZOS).save(R / f"assets/dados/{k}-chat.webp", quality=86)
    b.close()
