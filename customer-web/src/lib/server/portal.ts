export const sessionName = 'msm_customer_portal';
export const cookieOptions = (url: URL) => ({ path: '/', httpOnly: true, sameSite: 'lax' as const, secure: url.protocol === 'https:' });
const api = () => (process.env.MSM_API_BASE_URL ?? 'http://127.0.0.1:3000').replace(/\/$/, '');

export async function request<T>(fetcher: typeof fetch, path: string, token?: string, data?: object) {
  try {
    const response = await fetcher(api() + '/api/v1/customer-portal' + path, {
      method: data ? 'POST' : 'GET',
      headers: {
        ...(data ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: 'Bearer ' + token } : {})
      },
      body: data ? JSON.stringify(data) : undefined,
      signal: AbortSignal.timeout(22_000)
    });
    const body = await response.json();
    return response.ok
      ? { data: body as T, status: response.status, message: null }
      : { data: null, status: response.status, message: response.status < 500
          ? body.message ?? 'The request could not be completed.'
          : path.startsWith('/email') ? 'Email verification is temporarily unavailable.' : 'The service is temporarily unavailable.' };
  } catch {
    return { data: null, status: 503, message: 'The service is temporarily unavailable.' };
  }
}
