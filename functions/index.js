// / — the page; or, for whoever asks for markdown, the agents' edition (lib/agent-serve.js).
import { serve } from '../lib/agent-serve.js';

export const onRequest = (context) => {
  context.passThroughOnException?.(); // whatever happens in here, the page is served
  return serve(context);
};
