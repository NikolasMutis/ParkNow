import { LogIn, MapPinned, ParkingCircle } from 'lucide-react';

function AppHeader() {
  return (
    <header className="app-header">
      <a className="brand" href="#mapa" aria-label="Ir al mapa de ParkNow">
        <span className="brand-mark">
          <ParkingCircle size={28} aria-hidden="true" />
        </span>
        <span>
          <strong>ParkNow</strong>
          <small>Ipiales</small>
        </span>
      </a>

      <nav className="header-nav" aria-label="Navegacion principal">
        <a href="#mapa">
          <MapPinned size={18} aria-hidden="true" />
          Mapa
        </a>
        <a href="#administracion">
          <LogIn size={18} aria-hidden="true" />
          Administracion
        </a>
      </nav>
    </header>
  );
}

export default AppHeader;
