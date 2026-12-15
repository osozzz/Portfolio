"""Lee los PDF del CV como lo haría un ATS y falla si algo no se puede leer (DOC-37 §16, §24).

Para cada idioma revisa que el PDF exista, que tenga una sola página, que su texto extraíble
contenga el nombre, el correo, los títulos de sección, cada empresa y cada institución de la
proyección, que no haya nada con forma de teléfono ni otro correo y que el autor del PDF sea el nombre.
Si todo pasa, escribe meta.json con los datos del build.

Uso: uv run --project cv python -I cv/scripts/verify.py [--yaml-dir D] [--pdf-dir D] [--meta F]
"""

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

from pypdf import PdfReader
from ruamel.yaml import YAML

FILE = "Alejandro-Osorno-CV-{}.pdf"
# Nueve dígitos o más, con hasta dos separadores de teléfono entre cada uno, como en
# "(202) 555-0123"; las fechas usan "–" y no entran.
PHONE = re.compile(r"\+?\(?\d(?:[\s().-]{0,2}\d){8,}")


EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")


def stray_emails(text: str, allowed: str) -> list[str]:
    """Correos que no son el de contacto público (DOC-37 §10: nada de cuentas personales)."""
    return [m.rstrip(".") for m in EMAIL.findall(text) if m.rstrip(".") != allowed]


def flat(text: str) -> str:
    return " ".join(text.split())


def expected(doc: dict) -> list[str]:
    cv = doc["cv"]
    items = [cv["name"], cv["email"], *cv["sections"].keys()]
    for entries in cv["sections"].values():
        for e in entries:
            if isinstance(e, dict):
                items += [e[k] for k in ("company", "institution") if k in e]
    return items


def check(locale: str, yaml_dir: Path, pdf_dir: Path) -> tuple[list[str], dict]:
    doc = YAML(typ="safe").load((yaml_dir / f"cv.{locale}.yaml").read_text(encoding="utf-8"))
    pdf = pdf_dir / FILE.format(locale.upper())
    if not pdf.exists():
        return [f"No existe {pdf}. Corre pnpm cv:build."], {}
    reader = PdfReader(pdf)
    errors = []
    if len(reader.pages) != 1:
        errors.append(f"{pdf.name} tiene {len(reader.pages)} páginas; el CV debe caber en una.")
    text = flat(" ".join(p.extract_text() or "" for p in reader.pages))
    errors += [f"{pdf.name}: no aparece: {s}" for s in expected(doc) if flat(str(s)) not in text]
    errors += [f"{pdf.name}: hay un correo que no es el de contacto: {m}" for m in stray_emails(text, doc["cv"]["email"])]
    if match := PHONE.search(text):
        errors.append(f"{pdf.name}: hay algo con forma de teléfono: {match.group()}")
    author = (reader.metadata or {}).get("/Author")
    if author != doc["cv"]["name"]:
        errors.append(f"{pdf.name}: el autor del PDF es {author!r}, no {doc['cv']['name']!r}.")
    meta = {
        "locale": locale,
        "path": f"/cv/{pdf.name}",
        "content_date": str(doc.get("settings", {}).get("current_date", "")),
        "pages": len(reader.pages),
    }
    return errors, meta


def main() -> int:
    # -I ignora PYTHONUTF8; sin esto, en Windows los mensajes con tildes salen dañados.
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8")
    args = argparse.ArgumentParser()
    args.add_argument("--yaml-dir", default="cv/generated", type=Path)
    args.add_argument("--pdf-dir", default="public/cv", type=Path)
    args.add_argument("--meta", default="cv/generated/meta.json", type=Path)
    a = args.parse_args()

    errors, metas = [], []
    for locale in ("en", "es"):
        e, m = check(locale, a.yaml_dir, a.pdf_dir)
        errors += e
        metas.append(m)
    if errors:
        print("\n".join(f"- {e}" for e in errors), file=sys.stderr)
        return 1
    revision = subprocess.run(
        ["git", "log", "-1", "--format=%H", "--", "content/canonical"],
        capture_output=True, text=True, check=False,
    ).stdout.strip()
    for m in metas:
        m["content_revision"] = revision
    a.meta.write_text(json.dumps(metas, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"CV verificado: {', '.join(m['path'] for m in metas)}; datos en {a.meta}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
