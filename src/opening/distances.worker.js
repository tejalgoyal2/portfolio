import { distances } from './distances';

self.onmessage = ({ data: { alpha, w, h, q } }) => {
  const far = distances(alpha, w, h, q);
  self.postMessage({ far }, [far.buffer]);
};
