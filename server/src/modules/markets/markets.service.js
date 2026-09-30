const AppError = require('../../utils/AppError');
const marketsRepository = require('./markets.repository');

const UNIQUE_VIOLATION = '23505';

const marketsService = {
  createMarket: async (data) => {
    try {
      return await marketsRepository.create(data);
    } catch (err) {
      if (err.code === UNIQUE_VIOLATION) {
        throw new AppError('A market with this name, state, and district already exists', 409, 'Conflict');
      }
      throw err;
    }
  },

  getMarketById: async (id) => {
    const market = await marketsRepository.findById(id);
    if (!market) {
      throw new AppError('Market not found', 404, 'NotFound');
    }
    return market;
  },

  updateMarket: async (id, data) => {
    await marketsService.getMarketById(id);
    try {
      return await marketsRepository.update(id, data);
    } catch (err) {
      if (err.code === UNIQUE_VIOLATION) {
        throw new AppError('A market with this name, state, and district already exists', 409, 'Conflict');
      }
      throw err;
    }
  },

  deleteMarket: async (id) => {
    await marketsService.getMarketById(id);
    await marketsRepository.softDelete(id);
  },

  listMarkets: async ({ page, limit, search, status }) => {
    const { items, total } = await marketsRepository.list({ page, limit, search, status });
    return {
      items,
      page,
      limit,
      total,
      totalPages: Math.max(Math.ceil(total / limit), 1),
    };
  },
};

module.exports = marketsService;
