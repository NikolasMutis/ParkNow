import { Clock3, Search, SlidersHorizontal } from 'lucide-react';
import MapView from './MapView.jsx';
import ParkingCard from './ParkingCard.jsx';

const statusOptions = [
  { value: 'todos', label: 'Todos' },
  { value: 'disponible', label: 'Disponible' },
  { value: 'parcial', label: 'Parcial' },
  { value: 'lleno', label: 'Lleno' },
];

function PublicMapSection({
  dataState,
  parkingLots,
  allParkingLots,
  selectedParkingLot,
  query,
  statusFilter,
  onQueryChange,
  onStatusFilterChange,
  onSelectParkingLot,
}) {
  return (
    <section className="public-section" id="mapa">
      <div className="section-heading">
        <div>
          <h1>Encuentra parqueaderos disponibles en Ipiales</h1>
        </div>
        <span className={`data-pill ${dataState}`}>
          <Clock3 size={16} aria-hidden="true" />
          {dataState === 'supabase' ? 'Datos desde Supabase' : 'Datos de demostracion'}
        </span>
      </div>

      <div className="map-layout">
        <aside className="search-panel" aria-label="Busqueda de parqueaderos">
          <label className="search-box" htmlFor="parking-search">
            <Search size={20} aria-hidden="true" />
            <input
              id="parking-search"
              type="search"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder="Buscar por nombre, direccion o zona"
            />
          </label>

          <div className="filter-row" aria-label="Filtro de disponibilidad">
            <SlidersHorizontal size={18} aria-hidden="true" />
            {statusOptions.map((option) => (
              <button
                className={statusFilter === option.value ? 'filter-chip active' : 'filter-chip'}
                key={option.value}
                type="button"
                onClick={() => onStatusFilterChange(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="result-count">
            <strong>{parkingLots.length}</strong>
            <span>resultados encontrados</span>
          </div>

          <div className="parking-list">
            {parkingLots.map((parkingLot) => (
              <ParkingCard
                isSelected={selectedParkingLot?.id === parkingLot.id}
                key={parkingLot.id}
                parkingLot={parkingLot}
                onSelect={() => onSelectParkingLot(parkingLot.id)}
              />
            ))}
          </div>
        </aside>

        <MapView
          parkingLots={allParkingLots}
          visibleParkingLots={parkingLots}
          selectedParkingLot={selectedParkingLot}
          onSelectParkingLot={onSelectParkingLot}
        />
      </div>
    </section>
  );
}

export default PublicMapSection;
