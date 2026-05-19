import { useEffect, useRef, useState } from 'react';
import { LocateFixed, MapPin } from 'lucide-react';
import { getStatusMeta } from '../utils/availability.js';

const IPIALES_CENTER = { lat: 0.825, lng: -77.64 };
const MAP_SCRIPT_ID = 'google-maps-script';

function loadGoogleMaps(apiKey) {
  if (window.google?.maps) return Promise.resolve(window.google.maps);

  const existingScript = document.getElementById(MAP_SCRIPT_ID);
  if (existingScript) {
    return new Promise((resolve, reject) => {
      existingScript.addEventListener('load', () => resolve(window.google.maps), { once: true });
      existingScript.addEventListener('error', reject, { once: true });
    });
  }

  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.id = MAP_SCRIPT_ID;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}`;
    script.async = true;
    script.defer = true;
    script.addEventListener('load', () => resolve(window.google.maps), { once: true });
    script.addEventListener('error', reject, { once: true });
    document.head.appendChild(script);
  });
}

function MapView({ parkingLots, visibleParkingLots, selectedParkingLot, onSelectParkingLot }) {
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const googleMapRef = useRef(null);
  const [mapMode, setMapMode] = useState('fallback');

  useEffect(() => {
    const apiKey = getGoogleMapsApiKey();
    if (!apiKey || !mapRef.current) {
      setMapMode('fallback');
      return;
    }

    let isMounted = true;

    loadGoogleMaps(apiKey)
      .then((maps) => {
        if (!isMounted || !mapRef.current) return;

        googleMapRef.current = new maps.Map(mapRef.current, {
          center: IPIALES_CENTER,
          zoom: 14,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
        });
        setMapMode('google');
      })
      .catch(() => setMapMode('fallback'));

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (mapMode !== 'google' || !window.google?.maps || !googleMapRef.current) return;

    markersRef.current.forEach((marker) => marker.setMap(null));
    markersRef.current = visibleParkingLots.map((parkingLot) => {
      const meta = getStatusMeta(parkingLot.status);
      const marker = new window.google.maps.Marker({
        position: { lat: Number(parkingLot.latitude), lng: Number(parkingLot.longitude) },
        map: googleMapRef.current,
        title: parkingLot.name,
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          fillColor: meta.color,
          fillOpacity: 0.95,
          strokeColor: '#ffffff',
          strokeWeight: selectedParkingLot?.id === parkingLot.id ? 4 : 2,
          scale: selectedParkingLot?.id === parkingLot.id ? 12 : 9,
        },
      });

      marker.addListener('click', () => onSelectParkingLot(parkingLot.id));
      return marker;
    });
  }, [mapMode, onSelectParkingLot, selectedParkingLot?.id, visibleParkingLots]);

  return (
    <section className="map-panel" aria-label="Mapa de disponibilidad">
      <div className="map-toolbar">
        <div>
          <h2>{selectedParkingLot?.name ?? 'Parqueaderos registrados'}</h2>
        </div>
        <span className="map-mode">
          <LocateFixed size={16} aria-hidden="true" />
          {mapMode === 'google' ? 'Google Maps' : 'Vista local'}
        </span>
      </div>

      <div className="map-canvas" ref={mapRef}>
        {mapMode === 'fallback' && (
          <FallbackMap
            parkingLots={parkingLots}
            visibleParkingLots={visibleParkingLots}
            selectedParkingLot={selectedParkingLot}
            onSelectParkingLot={onSelectParkingLot}
          />
        )}
      </div>

      {selectedParkingLot && (
        <div className="detail-strip">
          <span className={`status-dot ${selectedParkingLot.status}`} aria-hidden="true" />
          <div>
            <strong>{selectedParkingLot.availableSpaces} cupos disponibles</strong>
            <span>
              {selectedParkingLot.address} - {selectedParkingLot.schedule}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}

function getGoogleMapsApiKey() {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim();

  if (!apiKey || apiKey.includes('tu_api_key') || apiKey.includes('google_maps')) {
    return '';
  }

  return apiKey.startsWith('AIza') ? apiKey : '';
}

function FallbackMap({ visibleParkingLots, selectedParkingLot, onSelectParkingLot }) {
  return (
    <div className="fallback-map" role="img" aria-label="Mapa visual de parqueaderos en Ipiales">
      <span className="road road-main" />
      <span className="road road-secondary" />
      <span className="road road-market" />
      <span className="zone-label center">Centro</span>
      <span className="zone-label north">Norte</span>
      <span className="zone-label south">Terminal</span>

      {visibleParkingLots.map((parkingLot) => {
        const meta = getStatusMeta(parkingLot.status);
        return (
          <button
            className={selectedParkingLot?.id === parkingLot.id ? 'map-marker active' : 'map-marker'}
            key={parkingLot.id}
            style={{
              '--marker-x': `${parkingLot.mapPosition.x}%`,
              '--marker-y': `${parkingLot.mapPosition.y}%`,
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

export default MapView;
