const countryCoordinates = {
  US: { lat: 37.0902, lon: -95.7129 },
  CN: { lat: 35.8617, lon: 104.1954 },
  RU: { lat: 61.5240, lon: 105.3188 },
  DE: { lat: 51.1657, lon: 10.4515 },
  FR: { lat: 46.2276, lon: 2.2137 },
  GB: { lat: 55.3781, lon: -3.4360 },
  JP: { lat: 36.2048, lon: 138.2529 },
  IN: { lat: 20.5937, lon: 78.9629 },
  BR: { lat: -14.2350, lon: -51.9253 },
  AU: { lat: -25.2744, lon: 133.7751 },
  CA: { lat: 56.1304, lon: -106.3468 },
  KR: { lat: 35.9078, lon: 127.7669 },
  IT: { lat: 41.8719, lon: 12.5674 },
  ES: { lat: 40.4637, lon: -3.7492 },
  MX: { lat: 23.6345, lon: -102.5528 }
};

const getCountryCoordinates = (countryCode) => {
  return countryCoordinates[countryCode] || null;
};

const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

const toRad = (deg) => deg * (Math.PI / 180);

const getBoundingBox = (lat, lon, radiusKm) => {
  const latDelta = radiusKm / 111.0;
  const lonDelta = radiusKm / (111.0 * Math.cos(lat * Math.PI / 180));
  
  return {
    minLat: lat - latDelta,
    maxLat: lat + latDelta,
    minLon: lon - lonDelta,
    maxLon: lon + lonDelta
  };
};

const isValidCoordinates = (lat, lon) => {
  return lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
};

const getRegionFromCoordinates = (lat, lon) => {
  if (lon < -30) return 'americas';
  if (lon < 60) return 'europe';
  if (lon < 150) return 'asia';
  return 'oceania';
};

module.exports = {
  getCountryCoordinates,
  calculateDistance,
  getBoundingBox,
  isValidCoordinates,
  getRegionFromCoordinates
};
