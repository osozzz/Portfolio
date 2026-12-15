import preview from "../../../.storybook/preview";
import { Surface } from "./Surface";

// Fondo de rayas decorativo para que se note cuánto deja pasar cada material.
const backdrop = {
  padding: "var(--space-8)",
  borderRadius: "var(--radius-xl)",
  background:
    "repeating-linear-gradient(135deg, var(--color-signal) 0 12px, var(--color-info) 12px 24px, var(--color-warning) 24px 36px)",
};

const meta = preview.meta({
  title: "Primitives/Surface",
  component: Surface,
  parameters: {
    docs: {
      description: {
        component:
          "Material levels MAT-0 Solid, MAT-1 Frost, MAT-2 Liquid and MAT-3 Hero Glass. Contract: DOC-27 (Surface), DOC-39 §3–12 and §55–58. Try Transparency reduced/off in the toolbar.",
      },
    },
  },
  args: { material: "liquid", children: "Surface" },
  render: (args) => (
    <div style={backdrop}>
      <Surface
        {...args}
        style={{
          padding: "var(--space-6)",
          borderRadius: "var(--radius-lg)",
          minInlineSize: "16rem",
        }}
      />
    </div>
  ),
});

export const Solid = meta.story({ args: { material: "solid", children: "MAT-0 Solid" } });
export const Frost = meta.story({ args: { material: "frost", children: "MAT-1 Frost" } });
export const Liquid = meta.story({ args: { material: "liquid", children: "MAT-2 Liquid" } });
export const Hero = meta.story({ args: { material: "hero", children: "MAT-3 Hero Glass" } });
