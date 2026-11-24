import { RendererPlugin } from "@formulavize/renderer-api-formulavize";
import MinimalExampleRenderer from "./MinimalExampleRenderer.vue";
import { minimalRendererMeta } from "./meta.js";

export { MINIMAL_RENDERER_NAME } from "./meta.js";

/**
 * A minimal renderer plugin - a worked-through example of the renderer contract.
 */
export const minimalPlugin: RendererPlugin = {
  ...minimalRendererMeta,
  component: MinimalExampleRenderer,
};
