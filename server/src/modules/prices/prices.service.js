const AppError = require('../../utils/AppError');
const { parseCsv } = require('../../utils/csv.util');
const pricesRepository = require('./prices.repository');
const { validatePriceFields } = require('./prices.validation');

const FOREIGN_KEY_VIOLATION = '23503';

const pricesService = {
  createPrice: async (data) => {
    try {
      return await pricesRepository.create(data);
    } catch (err) {
      if (err.code === FOREIGN_KEY_VIOLATION) {
        throw new AppError('crop_id or market_id does not exist', 400, 'ValidationError');
      }
      throw err;
    }
  },

  getPriceById: async (id) => {
    const price = await pricesRepository.findById(id);
    if (!price) throw new AppError('Price record not found', 404, 'NotFound');
    return price;
  },

  updatePrice: async (id, fields) => {
    await pricesService.getPriceById(id);
    return pricesRepository.update(id, fields);
  },

  deletePrice: async (id) => {
    const deleted = await pricesRepository.remove(id);
    if (!deleted) throw new AppError('Price record not found', 404, 'NotFound');
  },

  listPrices: async (query) => {
    const { items, total } = await pricesRepository.list(query);
    return {
      items,
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(Math.ceil(total / query.limit), 1),
    };
  },

  importCsv: async (buffer) => {
    const records = parseCsv(buffer.toString('utf8'));
    if (records.length === 0) {
      throw new AppError('CSV file has no data rows', 400, 'ValidationError');
    }

    const rows = [];
    const errors = [];

    records.forEach((record, index) => {
      const rowNum = index + 2; // +1 for header, +1 for 1-based
      const parsed = {
        crop_id: Number(record.crop_id),
        market_id: Number(record.market_id),
        price_date: record.price_date,
        min_price: Number(record.min_price),
        max_price: Number(record.max_price),
        modal_price: Number(record.modal_price),
        source: record.source || 'csv_import',
      };
      const error = validatePriceFields(parsed);
      if (error) {
        errors.push(`Row ${rowNum}: ${error}`);
      } else {
        rows.push(parsed);
      }
    });

    if (errors.length > 0) {
      throw new AppError(`CSV validation failed: ${errors.join('; ')}`, 400, 'ValidationError');
    }

    try {
      const count = await pricesRepository.bulkUpsert(rows);
      return { rowsProcessed: count };
    } catch (err) {
      if (err.code === FOREIGN_KEY_VIOLATION) {
        throw new AppError('CSV contains crop_id/market_id values that do not exist', 400, 'ValidationError');
      }
      throw err;
    }
  },
};

module.exports = pricesService;
