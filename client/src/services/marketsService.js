const STORAGE_KEY = 'agri-predict-markets';

const readMarkets = () => {
	try {
		return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
	} catch {
		return [];
	}
};

const writeMarkets = (markets) => localStorage.setItem(STORAGE_KEY, JSON.stringify(markets));
const delay = () => new Promise((resolve) => setTimeout(resolve, 120));

const marketsService = {
	// Temporary local adapter: the current server market module has no routes or handlers.
	list: async () => {
		await delay();
		return readMarkets().sort((a, b) => a.name.localeCompare(b.name));
	},
	get: async (id) => {
		await delay();
		return readMarkets().find((market) => String(market.id) === String(id)) || null;
	},
	create: async (data) => {
		await delay();
		const markets = readMarkets();
		const market = { ...data, id: Date.now(), createdAt: new Date().toISOString() };
		writeMarkets([...markets, market]);
		return market;
	},
	update: async (id, data) => {
		await delay();
		const markets = readMarkets();
		const updated = markets.map((market) => String(market.id) === String(id) ? { ...market, ...data } : market);
		writeMarkets(updated);
		return updated.find((market) => String(market.id) === String(id)) || null;
	},
	remove: async (id) => {
		await delay();
		writeMarkets(readMarkets().filter((market) => String(market.id) !== String(id)));
	},
};

export default marketsService;
