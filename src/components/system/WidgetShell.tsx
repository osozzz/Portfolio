import { useId, type ReactNode } from "react";
import { Surface } from "../primitives/Surface";
import "./widget-shell.css";

type WidgetShellProps = {
  size: "S" | "M" | "L";
  title: string;
  status?: "ready" | "loading" | "error";
  errorMessage?: string;
  // ponytail: selected es solo visual hasta que el modo de personalización (DOC-40 §14) defina su semántica.
  selected?: boolean;
  children?: ReactNode;
};

// Contenedor de widgets del sistema en tamaños semánticos S/M/L (DOC-38 §14, DOC-39 §16, DOC-40 §13).
export function WidgetShell({
  size,
  title,
  status = "ready",
  errorMessage,
  selected,
  children,
}: WidgetShellProps) {
  const titleId = useId();

  return (
    <Surface
      as="section"
      material="liquid"
      className="ui-widget"
      aria-labelledby={titleId}
      aria-busy={status === "loading" || undefined}
      data-size={size}
      data-selected={selected || undefined}
    >
      <h3 id={titleId} className="ui-widget__title">
        {title}
      </h3>
      {status === "loading" && (
        // La carga conserva la geometría del widget (DOC-40 §20).
        <div className="ui-widget__skeleton" data-skeleton aria-hidden="true">
          <span />
          <span />
        </div>
      )}
      {status === "error" && <p className="ui-widget__error">{errorMessage}</p>}
      {status === "ready" && children}
    </Surface>
  );
}
