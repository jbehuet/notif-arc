import { config } from '#lib/server/config.js';

export const load = () => ({
	runtime: {
		isProduction: config.isProduction,
		context: config.context,
		storeName: config.storeName
	}
});
