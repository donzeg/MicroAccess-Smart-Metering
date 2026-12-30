import { defaultBrand } from '../../../web/src/lib/product/identity.js';
import type { LayoutServerLoad } from './$types';
import { request, sessionName } from '../lib/server/portal.js';

export const load: LayoutServerLoad = async ({ cookies, depends, fetch }) => {
  depends('msm:customer-inbox');
  const token = cookies.get(sessionName);
  const [inbox, brand] = await Promise.all([
    token ? request<{ unread: number }>(fetch, '/inbox/unread', token) : null,
    request<typeof defaultBrand>(fetch, '/branding')
  ]);
  return {
    unread: inbox?.data?.unread ?? null,
    branding: brand.data ?? defaultBrand,
    supportEmail: process.env.MSM_CUSTOMER_SUPPORT_EMAIL?.trim()
  };
};
