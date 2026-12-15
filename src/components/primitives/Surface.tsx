import type { HTMLAttributes } from "react";

export type Material = "solid" | "frost" | "liquid" | "hero";

type SurfaceProps = HTMLAttributes<HTMLElement> & {
  material: Material;
  as?: "div" | "section" | "article" | "aside";
};

// Superficie base: el material (MAT-0 a MAT-3) vive en tokens.css, no en cada componente (DOC-39 §62).
export function Surface({ material, as: Tag = "div", ...rest }: SurfaceProps) {
  return <Tag data-material={material} {...rest} />;
}
