# CV

Pipeline que genera el CV en PDF, en inglés y en español, a partir del contenido canónico (DOC-37).

Generated from canonical content and RenderCV configuration. Do not edit manually: si el PDF está mal, corrige `content/canonical/`, la proyección (`src/lib/cv/projection.ts`) o el diseño (`cv/design/`), y vuelve a generar.

## Comandos

| Comando | Qué hace |
|---|---|
| `pnpm cv:project` | Genera `cv/generated/cv.en.yaml` y `cv.es.yaml` desde `content/canonical/` y revisa la paridad EN/ES |
| `pnpm cv:validate` | Valida las dos proyecciones con el esquema de RenderCV |
| `pnpm cv:build` | Genera `public/cv/Alejandro-Osorno-CV-EN.pdf` y `-ES.pdf` |
| `pnpm cv:preview` | Genera una imagen PNG de cada página en `cv/generated/preview/` |
| `pnpm cv:verify` | Lee los PDF como un ATS: una página, textos obligatorios, sin teléfono; escribe `cv/generated/meta.json` |

## Herramientas

- RenderCV 2.8 y pypdf, con Python 3.13, fijados en `pyproject.toml` y `uv.lock`. Se instalan solos con `uv` la primera vez.
- Manrope (Regular y Bold), instancias estáticas de la fuente variable de Google Fonts, con licencia SIL OFL 1.1 (`fonts/OFL.txt`).
