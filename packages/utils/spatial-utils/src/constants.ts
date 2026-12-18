import { viv } from '@vitessce/gl';

function getDomains() {
  const domains: Record<string, [number, number]> = {};
  const needMin = ['Int8', 'Int16', 'Int32'];
  Object.entries(viv.DTYPE_VALUES).forEach(([dtype, { max }]) => {
    const min = needMin.includes(dtype) ? -(max + 1) : 0;
    domains[dtype] = [min, max];
  });
  return domains;
}

export const DOMAINS = getDomains();
