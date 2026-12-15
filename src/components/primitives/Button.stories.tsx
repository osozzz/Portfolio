import preview from "../../../.storybook/preview";
import { Button } from "./Button";

const meta = preview.meta({
  title: "Primitives/Button",
  component: Button,
  parameters: {
    docs: {
      description: {
        component:
          "Native button. Variants Primary, Secondary (default), Ghost and Danger. Contract: DOC-27 (Button), DOC-38 §27–28, DOC-40 §5–9, §16 and §20. Tab through the states to see the focus ring.",
      },
    },
  },
  args: { children: "Label" },
});

export const Primary = meta.story({ args: { variant: "primary" } });
export const Secondary = meta.story({ args: { variant: "secondary" } });
export const Ghost = meta.story({ args: { variant: "ghost" } });
export const Danger = meta.story({ args: { variant: "danger" } });
export const Disabled = meta.story({ args: { variant: "primary", disabled: true } });
export const Loading = meta.story({ args: { variant: "primary", loading: true } });

const variants = ["primary", "secondary", "ghost", "danger"] as const;

export const AllStates = meta.story({
  render: () => (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, auto)", gap: "var(--space-4)" }}>
      {variants.map((variant) => (
        <div key={variant} style={{ display: "contents" }}>
          <Button variant={variant}>{variant}</Button>
          <Button variant={variant} disabled>
            {variant} disabled
          </Button>
          <Button variant={variant} loading>
            {variant} loading
          </Button>
        </div>
      ))}
    </div>
  ),
});
