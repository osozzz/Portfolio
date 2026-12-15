import preview from "../../../.storybook/preview";
import { WidgetShell } from "./WidgetShell";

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
  render: (args) => (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(12, minmax(0, 1fr))",
        gap: "var(--space-4)",
      }}
    >
      <WidgetShell {...args} />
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
