import L from 'leaflet';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

const IPIALES_CENTER = [0.8237, -77.6364];

function createMarkerIcon(count, isFull) {
  const color = isFull ? '#c23b3b' : '#346f51';
  return L.divIcon({
    html: `<div style="
      width: 38px; height: 38px;
      background: ${color};
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-weight: 800;
      font-size: 11px;
      border: 3px solid white;
      box-shadow: 0 2px 8px rgba(0,0,0,0.3);
    ">${count}</div>`,
    iconSize: [38, 38],
    iconAnchor: [19, 19],
    className: '',
  });
}

function ParkingMap({ parkingLots = [], selectedLotId = null, onSelectLot = null, height = 430 }) {
  const markers = parkingLots.filter(
    (lot) => lot.latitude != null && lot.longitude != null
      && Number.isFinite(Number(lot.latitude)) && Number.isFinite(Number(lot.longitude)),
  );

  if (markers.length === 0) {
    return (
      <div style={{ height, background: '#e8f1f6', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#51616e', fontSize: '14px' }}>
        <MapContainer
          center={IPIALES_CENTER}
          zoom={14}
          style={{ height, width: '100%' }}
          scrollWheelZoom
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          />
        </MapContainer>
      </div>
    );
  }

  return (
    <MapContainer
      center={IPIALES_CENTER}
      zoom={14}
      style={{ height, width: '100%' }}
      scrollWheelZoom
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      />
      {markers.map((lot) => {
        const pos = [Number(lot.latitude), Number(lot.longitude)];
        const isFull = lot.availableSpaces <= 0;
        const isSelected = selectedLotId === lot.id;

        return (
          <Marker
            key={lot.id}
            position={pos}
            icon={createMarkerIcon(
              isSelected ? lot.availableSpaces : lot.availableSpaces,
              isFull,
            )}
          >
            {onSelectLot && (
              <Popup>
                <div style={{ textAlign: 'center', minWidth: '150px' }}>
                  <strong style={{ fontSize: '14px', color: '#20242b', display: 'block', marginBottom: '4px' }}>
                    {lot.name}
                  </strong>
                  <p style={{ margin: '4px 0', fontSize: '12px', color: '#51616e' }}>{lot.address}</p>
                  <p style={{ margin: '4px 0', fontSize: '12px' }}>
                    <span style={{ color: isFull ? '#c23b3b' : '#346f51', fontWeight: 700 }}>
                      {lot.availableSpaces} libres
                    </span>
                    {' de '}{lot.totalSpaces} puestos
                  </p>
                  <button
                    type="button"
                    onClick={() => onSelectLot(lot.id)}
                    style={{
                      background: '#346f51',
                      color: 'white',
                      border: 'none',
                      padding: '6px 16px',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontWeight: 600,
                      fontSize: '12px',
                      marginTop: '4px',
                    }}
                  >
                    Ver disponibilidad
                  </button>
                </div>
              </Popup>
            )}
          </Marker>
        );
      })}
    </MapContainer>
  );
}

export default ParkingMap;
