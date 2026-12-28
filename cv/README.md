# CV

Pipeline que genera el CV en PDF, en inglés y en español, a partir del contenido canónico (DOC-37).

> Generated from canonical content and RenderCV configuration. Do not edit manually.

Si el PDF está mal, corrige `content/canonical/`, la proyección (`src/lib/cv/projection.ts`) o el diseño (`cv/design/`), y vuelve a generar.

## Comandos

| Comando | Qué hace |
|---|---|
| `pnpm cv:project` | Genera `cv/generated/cv.{en,es}.yaml` y sus variantes con foto `cv.{en,es}.photo.yaml` desde `content/canonical/`, y revisa la paridad EN/ES |
| `pnpm cv:validate` | Valida las cuatro proyecciones con el esquema de RenderCV |
| `pnpm cv:build` | Genera `public/cv/Alejandro-Osorno-CV-EN.pdf`, `-ES.pdf` y sus versiones con foto `-EN-Photo.pdf` y `-ES-Photo.pdf` |
| `pnpm cv:preview` | Genera una imagen PNG de cada página en `cv/generated/preview/` |
| `pnpm cv:verify` | Lee los PDF como un ATS: una página, textos obligatorios, sin teléfono; escribe `cv/generated/meta.json` |

## Notas

- El PDF no muestra fecha de actualización. La fecha del contenido queda en `cv/generated/meta.json` y es la del último commit que tocó `content/canonical/` o `cv/selection.yaml`, no la del build; `CV_CONTENT_DATE=AAAA-MM-DD` la sobrescribe.
- Cada idioma debe caber en una página. Si el contenido crece, se ajusta la proyección o el espaciado, nunca el tamaño de letra (DOC-37, CVP-029 y CVP-030).
- Sin texto oculto ni palabras clave de relleno: lo que lee un ATS es lo mismo que lee una persona (CVP-033).

## Herramientas

- RenderCV 2.8 y pypdf, con Python 3.13, fijados en `pyproject.toml` y `uv.lock`. Se instalan solos con `uv` la primera vez.
- Manrope (Regular y Bold), instancias estáticas de la fuente variable de Google Fonts, con licencia SIL OFL 1.1 (`fonts/OFL.txt`).
