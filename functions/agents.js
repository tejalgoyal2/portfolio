// /agents — the whole resume on one plain page or, for whoever asks for it, as markdown (lib/agent-serve.js).
// /recruiter and /recruiters lead here: public/_redirects.
import { serve } from '../lib/agent-serve.js';

export const onRequest = (context) => {
  context.passThroughOnException?.();
  return serve(context);
};
