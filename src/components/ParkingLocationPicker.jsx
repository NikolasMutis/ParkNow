import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

const IPIALES_CENTER = [0.8249838, -77.6379561];
const DEFAULT_ZOOM = 15;
const SELECTED_ZOOM = 17;

const parkingMarkerIcon = L.icon({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

function ParkingLocationPicker({ latitude, longitude, onChange }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const hasCenteredSelectionRef = useRef(false);
  const selectedPosition = getValidPosition(latitude, longitude);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;

    const initialPosition = selectedPosition ?? IPIALES_CENTER;
    const map = L.map(containerRef.current, {
      zoomControl: true,
      scrollWheelZoom: true,
    }).setView(initialPosition, selectedPosition ? SELECTED_ZOOM : DEFAULT_ZOOM);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    map.on('click', (event) => {
      const nextLatitude = formatCoordinate(event.latlng.lat);
      const nextLongitude = formatCoordinate(event.latlng.lng);
      onChangeRef.current?.(nextLatitude, nextLongitude);
    });

    mapRef.current = map;
    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 0);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      hasCenteredSelectionRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current) return;

    if (!selectedPosition) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }

    if (!markerRef.current) {
      markerRef.current = L.marker(selectedPosition, { icon: parkingMarkerIcon }).addTo(mapRef.current);
    } else {
      markerRef.current.setLatLng(selectedPosition);
    }

    if (!hasCenteredSelectionRef.current) {
      mapRef.current.setView(selectedPosition, SELECTED_ZOOM);
      hasCenteredSelectionRef.current = true;
    }
  }, [selectedPosition?.[0], selectedPosition?.[1]]);

  return (
    <div className="location-picker">
      <p className="location-picker__hint">
        Ubique su parqueadero en el mapa. Haga clic sobre la ubicación exacta y se marcará automáticamente. Asegúrese de que el marcador quede en el lugar correcto antes de continuar.
      </p>
      <div className="location-picker__map" ref={containerRef} aria-label="Mapa para seleccionar la ubicación exacta del parqueadero" />
      <div className="location-picker__coords" aria-live="polite">
        <span>Latitud: <strong>{selectedPosition ? formatCoordinate(selectedPosition[0]) : 'Sin seleccionar'}</strong></span>
        <span>Longitud: <strong>{selectedPosition ? formatCoordinate(selectedPosition[1]) : 'Sin seleccionar'}</strong></span>
      </div>
    </div>
  );
}

function getValidPosition(latitude, longitude) {
  const parsedLatitude = parseCoordinate(latitude);
  const parsedLongitude = parseCoordinate(longitude);

  if (parsedLatitude === null || parsedLongitude === null) return null;
  if (parsedLatitude < -90 || parsedLatitude > 90) return null;
  if (parsedLongitude < -180 || parsedLongitude > 180) return null;

  return [parsedLatitude, parsedLongitude];
}

function parseCoordinate(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string' && value.trim() === '') return null;

  const parsedValue = Number(value);
  return Number.isFinite(parsedValue) ? parsedValue : null;
}

function formatCoordinate(value) {
  return Number(value).toFixed(6);
}

export default ParkingLocationPicker;
