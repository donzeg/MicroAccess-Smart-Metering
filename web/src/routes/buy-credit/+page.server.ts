import { error } from '@sveltejs/kit';

export const load = () => {
  error(410, 'Electricity purchases now use the separate customer website.');
};
