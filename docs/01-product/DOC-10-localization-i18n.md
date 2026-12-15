---
id: DOC-10
title: "Localization, Language & Bilingual Behavior"
document_status: APPROVED
reconstructed: true
canonical_format: markdown
phase: Product Foundation
folder: 01-product
depends_on:
  - DOC-06
  - DOC-09
decision_families:
  - L10N
last_updated: 2026-12-15
approved_at: 2026-11-25
---

# DOC-10 — Localization, Language & Bilingual Behavior

> [!IMPORTANT]
> **Approved reconstructed baseline.** This file was reconstructed from established portfolio planning and the approved Interface Architecture package (DOC-20–DOC-32), then approved as the canonical baseline on 2026-09-15. Its reconstructed provenance is preserved for traceability; it must not contradict later approved documents or ADRs.


## 1. Scope

The public product supports Spanish and English as first-class locales.

## 2. Routing

Public routes use locale prefixes: `/en/...` and `/es/...`. Technical path vocabulary remains stable English across locales (`/es/projects/...`, not duplicated translated path structures). The language toggle preserves the current destination and meaningful route state.

## 3. Translation coverage

Both locales cover:

- navigation/system labels;
- project/professional content;
- settings/onboarding;
- form labels/validation/errors/success;
- achievements and Easter-egg text;
- 404/status/changelog/terminal responses;
- accessibility labels;
- metadata/SEO and OG text;
- CV content/artifacts;
- music prompt and sound/music control labels;
- legal pages (V1.0 privacy notice, later policy and terms), the Contact copy and the UGC age declaration;
- blog posts (a post may exist in one locale only; the index shows per-locale availability and never machine-translates).

No essential flow ships as mixed-language UI.

Baseline copy for the new surfaces (final wording may be refined in review):

| Key | EN | ES |
|---|---|---|
| music.prompt | Play background music? | ¿Reproducir música de fondo? |
| music.yes / music.no | Yes / No | Sí / No |
| sound.control.on / off | Turn music off / Turn music on | Apagar música / Encender música |
| contact.intro | The best way to reach me is email. | La mejor forma de escribirme es por correo. |
| contact.copy / contact.copied | Copy / Copied | Copiar / Copiado |
| contact.copyFailed | Couldn't copy. The address is selected so you can copy it. | No pudimos copiar. La dirección quedó seleccionada para que la copies. |
| contact.emailMe | Email me | Escríbeme |
| contact.subject | Hello from alejosorno.space | Hola desde alejosorno.space |
| ugc.ageDeclaration | I am 18 or older, or I have my legal representative's authorization. | Soy mayor de 18 años o cuento con la autorización de mi representante legal. |
## 3A. Root `/` locale negotiation

Canonical content always lives under locale-prefixed routes. Root `/` is a redirect-only negotiation endpoint with this deterministic order:

1. non-sensitive `portfolio_locale` cookie (`en` or `es`) created by an explicit language choice;
2. supported best match from `Accept-Language`;
3. fallback locale **English (`en`)**.

Root responds with a **307 temporary redirect** to `/en` or `/es`, uses no geolocation, and is not itself canonical content. The redirect response is private/non-cacheable (`Cache-Control: private, no-store`) and varies on `Cookie, Accept-Language` as applicable.

Language switching on a locale-prefixed page updates `portfolio_locale` and preserves the equivalent route/context. `hreflang` includes `en` and `es`; `x-default` points to the deterministic default `/en`, not to the negotiation endpoint.

An unsupported locale prefix (for example `/fr` or `/fr/projects`) returns **404** with the bilingual not-found page. The locale is never guessed and no redirect is issued, so no duplicate URL exists for search engines.

`portfolio_locale` is set only by an explicit choice in the language switch: `Path=/; Max-Age=31536000; SameSite=Lax`, plus `Secure` over HTTPS. It stores nothing but `en` or `es`, is never sent to third parties and only affects the root redirect, so it is a strictly functional preference that needs no consent banner; the V1.0 privacy notice (ADR-008) lists it. Without JavaScript the switch still navigates; only the root stops remembering the choice. An invalid cookie value is ignored, never reflected into the redirect.


## 4. Content source model

Exact canonical translation schema is defined in DOC-36. The direction is structured language variants rather than `if (lang === 'es')` conditionals scattered through components.

## 5. Fallback

A missing optional translation may fall back safely during development, but production content validation should detect missing required locale keys/fields. Public release should not silently show untranslated raw keys.

## 6. Formatting

Dates, relative time, numbers and accessible labels use locale-aware formatting. Project technology/product names remain proper names. External source headlines normally retain source language unless a summary/translation is intentionally provided and labeled.

## 7. Layout implications

Spanish/English length differences must not break fixed-height controls. Text reflow is normal; UI does not rely on pixel-identical label widths. Responsive testing includes both locales.

## 8. CV

Both `cv.en` and `cv.es` share design structure but localize content. Language switching inside the CV surface does not create separate competing implementations.

## 9. Terminal

Useful aliases may support both languages (`help/ayuda`, `projects/proyectos`, etc.). Unix-flavored joke commands such as `sudo` remain universal. Terminal is optional and never becomes a localization blocker for core content.

## 10. SEO localization

Localized routes define correct canonical/hreflang/alternate metadata. Language switch does not create duplicate or ambiguous canonical content.

## 11. Decisions

- **L10N-001** ES and EN are equal product locales.
- **L10N-002** Route structure uses stable English technical slugs beneath locale prefixes.
- **L10N-003** Locale switch preserves current destination/context.
- **L10N-004** Essential feedback/errors/metadata are localized, not only primary page copy.
- **L10N-005** Content validation should catch missing required translations before release.
- **L10N-006** Legal texts and consent notices exist in both locales with equivalent meaning; the Spanish legal text governs where Colombian law requires it (ADR-008).
- **L10N-007** Blog posts may be single-locale; availability is explicit and never auto-translated (ADR-007).
