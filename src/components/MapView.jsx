import { Car, CheckCircle2, CircleOff, Grid3X3, MapPin } from 'lucide-react';
import { getStatusMeta } from '../utils/availability.js';

const markerPositions = [
  { x: 45, y: 42 },
  { x: 25, y: 72 },
  { x: 58, y: 35 },
  { x: 69, y: 22 },
  { x: 36, y: 25 },
  { x: 72, y: 62 },
  { x: 18, y: 43 },
  { x: 52, y: 76 },
];

function MapView({ visibleParkingLots, selectedParkingLot, onSelectParkingLot }) {
  return (
    <section className="map-panel" aria-label="Mapa de disponibilidad">
      <div className="map-toolbar">
        <div>
          <h2>{selectedParkingLot?.name ?? 'Parqueaderos registrados'}</h2>
        </div>
        <span className="map-mode">
          <Grid3X3 size={16} aria-hidden="true" />
          Vista de puestos
        </span>
      </div>

      <div className="map-canvas">
        <FallbackMap
          visibleParkingLots={visibleParkingLots}
          selectedParkingLot={selectedParkingLot}
          onSelectParkingLot={onSelectParkingLot}
        />
      </div>

      {selectedParkingLot && (
        <ParkingSpacesView parkingLot={selectedParkingLot} />
      )}
    </section>
  );
}

function FallbackMap({ visibleParkingLots, selectedParkingLot, onSelectParkingLot }) {
  return (
    <div className="fallback-map" role="img" aria-label="Selector visual de parqueaderos en Ipiales">
      <span className="road road-main" />
      <span className="road road-secondary" />
      <span className="road road-market" />
      <span className="zone-label center">Centro</span>
      <span className="zone-label north">Norte</span>
      <span className="zone-label south">Terminal</span>

      {visibleParkingLots.map((parkingLot, index) => {
        const meta = getStatusMeta(parkingLot.status);
        const position = markerPositions[index % markerPositions.length];

        return (
          <button
            className={selectedParkingLot?.id === parkingLot.id ? 'map-marker active' : 'map-marker'}
            key={parkingLot.id}
            style={{
              '--marker-x': `${position.x}%`,
              '--marker-y': `${position.y}%`,
              '--marker-color': meta.color,
            }}
            type="button"
            onClick={() => onSelectParkingLot(parkingLot.id)}
            title={`${parkingLot.name}: ${meta.label}`}
          >
            <MapPin size={22} aria-hidden="true" />
            <span>{parkingLot.availableSpaces}</span>
          </button>
        );
      })}
    </div>
  );
}

function ParkingSpacesView({ parkingLot }) {
  const totalSpaces = Math.max(Number(parkingLot.totalSpaces) || 0, 0);
  const availableSpaces = Math.min(Math.max(Number(parkingLot.availableSpaces) || 0, 0), totalSpaces);
  const occupiedSpaces = totalSpaces - availableSpaces;
  const spaces = Array.from({ length: totalSpaces }, (_, index) => ({
    id: index + 1,
    isAvailable: index < availableSpaces,
  }));

  return (
    <div className="spaces-panel" aria-label={`Puestos de ${parkingLot.name}`}>
      <div className="spaces-summary">
        <span className={`status-dot ${parkingLot.status}`} aria-hidden="true" />
        <div>
          <strong>{availableSpaces} libres de {totalSpaces} puestos</strong>
          <span>{parkingLot.address} - {parkingLot.schedule}</span>
        </div>
      </div>

      <div className="spaces-legend" aria-label="Leyenda de puestos">
        <span>
          <CheckCircle2 size={16} aria-hidden="true" />
          Libre
        </span>
        <span>
          <CircleOff size={16} aria-hidden="true" />
          Ocupado
        </span>
      </div>

      <div className="parking-spaces-grid">
        {spaces.map((space) => (
          <span
            className={space.isAvailable ? 'parking-space available' : 'parking-space occupied'}
            key={space.id}
            title={`Puesto ${space.id}: ${space.isAvailable ? 'Libre' : 'Ocupado'}`}
          >
            <Car size={16} aria-hidden="true" />
            {space.id}
          </span>
        ))}
      </div>

      <div className="spaces-footer">
        <strong>{occupiedSpaces}</strong>
        <span>puestos ocupados</span>
      </div>
    </div>
  );
}

export default MapView;
