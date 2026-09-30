const AppError = require('../../utils/AppError');
const cropsRepository = require('./crops.repository');

const UNIQUE_VIOLATION = '23505';

const cropsService = {
  createCrop: async (data) => {
    try {
      return await cropsRepository.create(data);
    } catch (err) {
      if (err.code === UNIQUE_VIOLATION) {
        throw new AppError('A crop with this name and variety already exists', 409, 'Conflict');
      }
      throw err;
    }
  },

  getCropById: async (id) => {
    const crop = await cropsRepository.findById(id);
    if (!crop) {
      throw new AppError('Crop not found', 404, 'NotFound');
    }
    return crop;
  },

  updateCrop: async (id, data) => {
    await cropsService.getCropById(id);
    try {
      return await cropsRepository.update(id, data);
    } catch (err) {
      if (err.code === UNIQUE_VIOLATION) {
        throw new AppError('A crop with this name and variety already exists', 409, 'Conflict');
      }
      throw err;
    }
  },

  deleteCrop: async (id) => {
    await cropsService.getCropById(id);
    await cropsRepository.softDelete(id);
  },

  listCrops: async ({ page, limit, search, status }) => {
    const { items, total } = await cropsRepository.list({ page, limit, search, status });
    return {
      items,
      page,
      limit,
      total,
      totalPages: Math.max(Math.ceil(total / limit), 1),
    };
  },
};

module.exports = cropsService;
