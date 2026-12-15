import preview from "../../../.storybook/preview";
import { WidgetShell } from "./WidgetShell";

const footprint = {
  S: { columns: 4, height: "16rem" },
  M: { columns: 6, height: "24rem" },
  L: { columns: 8, height: "32rem" },
} as const;

const meta = preview.meta({
  title: "System/WidgetShell",
  component: WidgetShell,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "System widget shell in semantic sizes S/M/L on a 12-column field. Contract: DOC-38 §14, DOC-39 §16, DOC-40 §10, §13 and §20. Placeholder content only.",
      },
    },
  },
  args: {
    size: "M",
    title: "Now building",
    children: <p style={{ margin: 0 }}>Placeholder content.</p>,
  },
  // La huella la pone el layout del campo (DOC-38 §14–15); aquí, las iniciales de Expanded/Wide.
  render: (args) => (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(12, minmax(0, 1fr))",
        gap: "var(--space-4)",
      }}
    >
      <div
        style={{
          gridColumn: `span ${footprint[args.size].columns}`,
          display: "grid",
          minBlockSize: footprint[args.size].height,
        }}
      >
        <WidgetShell {...args} />
      </div>
    </div>
  ),
});

export const Small = meta.story({ args: { size: "S", title: "Status" } });
export const Medium = meta.story({ args: { size: "M" } });
export const Large = meta.story({ args: { size: "L", title: "Project media" } });
export const Loading = meta.story({ args: { status: "loading" } });
export const Error = meta.story({
  args: { status: "error", errorMessage: "Could not load this widget. Try again later." },
});
export const Selected = meta.story({ args: { selected: true } });
