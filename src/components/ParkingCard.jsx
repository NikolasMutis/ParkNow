import { MapPinned, Phone, Timer } from 'lucide-react';
import { getStatusMeta } from '../utils/availability.js';

function ParkingCard({ parkingLot, isSelected, onSelect }) {
  const statusMeta = getStatusMeta(parkingLot.status);

  return (
    <button
      className={isSelected ? 'parking-card selected' : 'parking-card'}
      type="button"
      onClick={onSelect}
    >
      <span className="parking-card-top">
        <strong>{parkingLot.name}</strong>
        <span className={`status-badge ${parkingLot.status}`}>{statusMeta.label}</span>
      </span>

      <span className="card-line">
        <MapPinned size={16} aria-hidden="true" />
        {parkingLot.address}
      </span>
      <span className="card-line">
        <Timer size={16} aria-hidden="true" />
        {parkingLot.schedule}
      </span>
      <span className="card-line">
        <Phone size={16} aria-hidden="true" />
        {parkingLot.phone}
      </span>

      <span className="capacity-row">
        <span>
          <strong>{parkingLot.availableSpaces}</strong> libres
        </span>
        <span>{parkingLot.totalSpaces} puestos</span>
      </span>
      <span className="capacity-track" aria-hidden="true">
        <span style={{ width: `${parkingLot.occupancyPercentage}%` }} />
      </span>
    </button>
  );
}

export default ParkingCard;
