export const statusMeta = {
  disponible: {
    label: 'Disponible',
    color: '#1f8f62',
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
