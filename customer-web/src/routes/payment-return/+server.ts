import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ url }) => {
  const reference = url.searchParams.get('reference') ?? '';
  const order = /^MSM-PAY-([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/.exec(reference);
  redirect(303, order ? '/?order=' + order[1] : '/');
};
