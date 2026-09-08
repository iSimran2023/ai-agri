const STORAGE_KEY = 'agri-predict-crop-metadata';

const readMetadata = () => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
};

const cropMetadataService = {
  get: (cropId) => readMetadata()[cropId] || {},
  save: (cropId, metadata) => {
    const allMetadata = readMetadata();
    allMetadata[cropId] = { ...allMetadata[cropId], ...metadata };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(allMetadata));
  },
  remove: (cropId) => {
    const allMetadata = readMetadata();
    delete allMetadata[cropId];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(allMetadata));
  },
};

export default cropMetadataService;
