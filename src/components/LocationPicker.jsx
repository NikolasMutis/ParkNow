import { useMapEvents } from 'react-leaflet';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const IPIALES_CENTER = [0.8237, -77.6364];

const locationIcon = L.divIcon({
  html: '<div style="width:32px;height:32px;background:#346f51;border-radius:50%;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;"><svg width="16" height="16" viewBox="0 0 24 24" fill="white"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3" fill="white"/></svg></div>',
  iconSize: [32, 32],
  iconAnchor: [16, 16],
  className: '',
});

function ClickHandler({ onLocationSelect }) {
  useMapEvents({
    click(e) {
      const lat = e.latlng.lat.toFixed(6);
      const lng = e.latlng.lng.toFixed(6);
      onLocationSelect(lat, lng);
    },
  });
  return null;
}

function LocationPicker({ latitude, longitude, onLocationSelect }) {
  const hasLocation = latitude && longitude
    && Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude));

  return (
    <div className="location-picker">
      <span className="price-selector-label">Ubicación en el mapa</span>
      <p className="location-picker-hint">Haz clic en el mapa para marcar la ubicación de tu parqueadero</p>
      <div className="location-picker-map">
        <MapContainer
          center={hasLocation ? [Number(latitude), Number(longitude)] : IPIALES_CENTER}
          zoom={hasLocation ? 16 : 14}
          style={{ height: '220px', width: '100%', borderRadius: '8px' }}
          scrollWheelZoom
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          />
          <ClickHandler onLocationSelect={onLocationSelect} />
          {hasLocation && (
            <Marker position={[Number(latitude), Number(longitude)]} icon={locationIcon}>
              <Popup>Ubicación seleccionada</Popup>
            </Marker>
          )}
        </MapContainer>
      </div>
    </div>
  );
}

export default LocationPicker;
