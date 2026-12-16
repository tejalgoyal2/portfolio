// /agents — the agents' edition, as a page or, for whoever asks for it, as markdown (lib/agent-serve.js).
import { serve } from '../lib/agent-serve.js';

export const onRequest = (context) => {
  context.passThroughOnException?.();
  return serve(context);
};
