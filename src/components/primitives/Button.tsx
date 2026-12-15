import type { ButtonHTMLAttributes, MouseEvent, Ref } from "react";
import "./button.css";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  loading?: boolean;
  // React 19: ref llega como prop y viaja al <button> con el resto.
  ref?: Ref<HTMLButtonElement>;
};

// Botón nativo (DOC-27). Secondary por defecto: Signal no es el color de todos los controles (DOC-34 §8).
// Cargando conserva el foco y la etiqueta pero ignora la activación, para evitar dobles envíos.
export function Button({
  variant = "secondary",
  loading = false,
  type = "button",
  className,
  onClick,
  children,
  ...rest
}: ButtonProps) {
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (loading) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  };

  return (
    <button
      {...rest}
      type={type}
      className={className ? `ui-button ${className}` : "ui-button"}
      data-variant={variant}
      aria-busy={loading || undefined}
      aria-disabled={loading || rest["aria-disabled"]}
      onClick={handleClick}
    >
      {loading && <span className="ui-button__spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}
