export const statusMeta = {
  disponible: {
    label: 'Disponible',
    color: '#1f8f62',
  },
  parcial: {
    label: 'Parcial',
    color: '#d99a1e',
  },
  lleno: {
    label: 'Lleno',
    color: '#c23b3b',
  },
};

export function normalizeParkingLot(parkingLot) {
  const occupancyPercentage = getOccupancyPercentage(parkingLot);
  const status = getAvailabilityStatus(parkingLot);

  return {
    ...parkingLot,
    occupancyPercentage,
    status,
  };
}

export function getAvailabilityStatus(parkingLot) {
  if (parkingLot.availableSpaces <= 0) return 'lleno';

  const availabilityRatio = parkingLot.availableSpaces / parkingLot.totalSpaces;
  if (availabilityRatio <= 0.25) return 'parcial';

  return 'disponible';
}

export function getOccupancyPercentage(parkingLot) {
  if (!parkingLot.totalSpaces) return 0;
  const occupiedSpaces = parkingLot.totalSpaces - parkingLot.availableSpaces;
  return Math.round((occupiedSpaces / parkingLot.totalSpaces) * 100);
}

export function getStatusMeta(status) {
  return statusMeta[status] ?? statusMeta.disponible;
}
