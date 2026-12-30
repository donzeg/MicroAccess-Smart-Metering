export const wallViews = {
	overview: { title: 'Operations overview', detail: 'Meter connectivity and reading freshness' },
	energy: { title: 'Energy flow', detail: 'Latest hourly supply and today’s energy split' },
	trends: { title: 'Power and trends', detail: 'Latest kW readings and seven days of consumption' },
	exceptions: { title: 'Priority exceptions', detail: 'Severity, affected counts and recommended actions' }
};

export type WallView = keyof typeof wallViews;
export const defaultLayout: WallView[] = ['overview', 'energy', 'trends', 'exceptions'];
export const isWallView = (value: unknown): value is WallView =>
	typeof value === 'string' && Object.hasOwn(wallViews, value);

export const wallUrl = (screen: number, view: WallView) => `/video-wall/${screen}?view=${view}`;
export const wallKey = (user: string) => `msm:video-wall:${user}`;

export function savedLayout(key: string): WallView[] {
	try {
		const layout: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
		if (Array.isArray(layout) && layout.length === defaultLayout.length && layout.every(isWallView)) {
			return layout;
		}
	} catch {
		// Private browsing and restricted storage can prevent restoring a layout.
	}
	return [...defaultLayout];
}
