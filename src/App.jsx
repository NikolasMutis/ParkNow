import {
  CalendarDays,
  Camera,
  Car,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Edit3,
  Eye,
  ImagePlus,
  Info,
  LayoutDashboard,
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import BrandLogo from './components/BrandLogo.jsx';
import AuthPanel from './components/AuthPanel.jsx';
import parkingDetailPhoto from './assets/parqueadero.jpg';
import strategicParkingPhoto from '../Diseño/Parqueaderos/parqueadero 1.png';
import { mockParkingLots } from './data/mockParkingLots.js';
import {
  deleteParkingLotRequest,
  getParkingLotRequests,
  getRegisteredUsers,
  signOutAdministrator,
  submitParkingLotRequest,
  updateParkingLotRequestStatus,
} from './services/parkingService.js';
import { isSupabaseConfigured } from './lib/supabaseClient.js';
import { getStatusMeta, normalizeParkingLot } from './utils/availability.js';

const googleMapsEmbedUrl = 'https://www.google.com/maps?q=Parqueaderos&ll=0.8236977,-77.636402&z=17&output=embed';
const REQUESTS_PER_PAGE = 3;
const USERS_PER_PAGE = 3;
const requestStatusOrder = {
  pendiente: 0,
  rechazado: 1,
  aprobado: 2,
};

const mapPositions = [
  { x: 38, y: 53 },
  { x: 49, y: 47 },
  { x: 62, y: 55 },
  { x: 42, y: 42 },
  { x: 55, y: 61 },
  { x: 31, y: 61 },
];

const initialSlots = createSlots(15, new Set([8]));

const initialParkingForm = {
  name: 'Central Station Parking',
  capacity: 15,
  address: 'Calle 45 #12-12, Sector Centro',
  phone: '+57 300 000 0000',
  latitude: '',
  longitude: '',
  motoRate: '$ 3.000',
  carRate: '$ 5.000',
  opening: '07:00 AM',
  closing: '10:00 PM',
  imagePreview: null, 
};

const initialRequests = [];
const initialUsers = [];

function App() {
  const [view, setView] = useState('home');
  const [authMode, setAuthMode] = useState('login');
  const [query, setQuery] = useState('');
  const [selectedLotId, setSelectedLotId] = useState('demo-norte');
  const [isRouteMapOpen, setIsRouteMapOpen] = useState(false);
  const [slots, setSlots] = useState(initialSlots);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [adminMode, setAdminMode] = useState('overview');
  const [parkingForm, setParkingForm] = useState(initialParkingForm);
  const [requests, setRequests] = useState(() => sortParkingRequests(initialRequests));
  const [users, setUsers] = useState(initialUsers);
  const [isRefreshingRequests, setIsRefreshingRequests] = useState(false);
  const [adminTab, setAdminTab] = useState('requests');
  const [detailRequest, setDetailRequest] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [authRedirect, setAuthRedirect] = useState(null);

  const parkingLots = useMemo(() => mockParkingLots.map(normalizeParkingLot), []);
  const selectedLot = parkingLots.find((lot) => lot.id === selectedLotId) ?? parkingLots[0];
  const filteredLots = useMemo(() => filterParkingLots(parkingLots, query), [parkingLots, query]);
  const slotStats = getSlotStats(slots);

  useEffect(() => {
    void refreshRequests();
    void refreshUsers();
  }, []);

  function showAuth(mode, redirect = null) {
    setAuthMode(mode);
    setAuthRedirect(redirect);
    setView('auth');
  }

  function goToParkingRegistration() {
    if (!currentUser) {
      showAuth('login', 'parking-registration');
      return;
    }

    setAdminMode('register');
    setView('parking');
  }

  function finishAdministratorLogin(userData) {
    setCurrentUser({
      email: userData?.user?.email ?? 'administrador@parknow.com',
      role: 'administrador',
    });

    if (authRedirect === 'parking-registration') {
      setAdminMode('register');
      setView('parking');
    } else {
      setView('home');
    }

    setAuthRedirect(null);
  }

  async function signOut() {
    try {
      await signOutAdministrator();
    } finally {
      setCurrentUser(null);
      setAuthRedirect(null);
      setDetailRequest(null);
      setAdminMode('overview');
      setView('home');
    }
  }

  function updateParkingForm(field, value) {
    if (field === 'capacity') {
      const nextCapacity = clampCapacity(value);
      setParkingForm((currentForm) => ({ ...currentForm, capacity: nextCapacity }));
      setSlots((currentSlots) => resizeSlots(currentSlots, nextCapacity));
      return;
    }

    setParkingForm((currentForm) => ({ ...currentForm, [field]: value }));
  }

  function updateSlotStatus(status) {
    if (!selectedSlot) return;
    setSlots((currentSlots) =>
      currentSlots.map((slot) => (slot.id === selectedSlot.id ? { ...slot, status } : slot)),
    );
    setSelectedSlot(null);
  }

  async function refreshRequests() {
    setIsRefreshingRequests(true);

    try {
      const databaseRequests = await getParkingLotRequests();
      if (isSupabaseConfigured) {
        setRequests(sortParkingRequests(databaseRequests));
      }
    } finally {
      setIsRefreshingRequests(false);
    }
  }

  async function refreshUsers() {
    const databaseUsers = await getRegisteredUsers();
    if (isSupabaseConfigured) {
      setUsers(databaseUsers);
    }
  }

  async function saveParkingForm() {
    if (adminMode === 'register') {
      const request = await submitParkingLotRequest(parkingForm);
      setRequests((currentRequests) => sortParkingRequests(upsertRequest(currentRequests, request)));
    }

    setAdminMode('overview');
  }

  async function updateRequestStatus(requestId, status) {
    setRequests((currentRequests) =>
      sortParkingRequests(currentRequests.map((request) => (request.id === requestId ? { ...request, status } : request))),
    );
    setDetailRequest((currentRequest) =>
      currentRequest?.id === requestId ? { ...currentRequest, status } : currentRequest,
    );

    const syncedRequest = await updateParkingLotRequestStatus(requestId, status);
    if (syncedRequest) {
      setRequests((currentRequests) => sortParkingRequests(upsertRequest(currentRequests, syncedRequest)));
      setDetailRequest((currentRequest) =>
        currentRequest?.id === syncedRequest.id ? { ...currentRequest, ...syncedRequest } : currentRequest,
      );
    }
  }

  async function deleteRequest(requestId) {
    setRequests((currentRequests) => currentRequests.filter((request) => request.id !== requestId));
    setDetailRequest((currentRequest) => (currentRequest?.id === requestId ? null : currentRequest));
    await deleteParkingLotRequest(requestId);
  }

  if (view === 'auth') {
    return (
      <AuthPanel
        initialMode={authMode}
        onAdministratorLogin={finishAdministratorLogin}
        onClose={() => {
          setAuthRedirect(null);
          setView('home');
        }}
        onSuperAdminLogin={() => {
          setCurrentUser({ email: 'admin@parknow.com', role: 'superadministrador' });
          setAuthRedirect(null);
          setDetailRequest(null);
          setAdminTab('requests');
          setView('superadmin');
        }}
      />
    );
  }

  return (
    <div className="app-shell">
      {view !== 'superadmin' && (
        <SiteHeader
          currentView={view}
          isLoggedIn={Boolean(currentUser)}
          onNavigate={setView}
          onShowAuth={showAuth}
          onSignOut={signOut}
        />
      )}

      {view === 'home' && (
        <HomePage
          filteredLots={filteredLots}
          query={query}
          onQueryChange={setQuery}
          onRegisterParking={goToParkingRegistration}
          onSelectLot={(lotId) => {
            setSelectedLotId(lotId);
            setView('availability');
          }}
        />
      )}

      {view === 'availability' && (
        <AvailabilityPage
          parkingLot={selectedLot}
          slots={slots}
          onOpenRouteMap={() => setIsRouteMapOpen(true)}
        />
      )}

      {view === 'parking' && (
        <ParkingManagementPage
          form={parkingForm}
          mode={adminMode}
          slots={slots}
          stats={slotStats}
          selectedSlot={selectedSlot}
          onEdit={() => setAdminMode('edit')}
          onFormChange={updateParkingForm}
          onSave={saveParkingForm}
          onSelectSlot={setSelectedSlot}
          onUpdateSlotStatus={updateSlotStatus}
          onCloseSlotModal={() => setSelectedSlot(null)}
        />
      )}

      {view === 'superadmin' && (
        <SuperAdminPage
          activeTab={adminTab}
          detailRequest={detailRequest}
          isRefreshingRequests={isRefreshingRequests}
          requests={requests}
          users={users}
          onBackToList={() => setDetailRequest(null)}
          onDeleteRequest={deleteRequest}
          onRefreshRequests={refreshRequests}
          onSelectRequest={setDetailRequest}
          onSetTab={setAdminTab}
          onSignOut={signOut}
          onUpdateRequestStatus={updateRequestStatus}
        />
      )}

      {isRouteMapOpen && (
        <RouteMapModal parkingLots={parkingLots} selectedLot={selectedLot} onClose={() => setIsRouteMapOpen(false)} />
      )}

      <SiteFooter />
    </div>
  );
}

function SiteHeader({ currentView, isLoggedIn, onNavigate, onShowAuth, onSignOut }) {
  const isParkingModule = currentView === 'parking';

  const defaultNavItems = [
    ['home', 'Inicio'],
    ['availability', 'Disponibilidad'],
  ];

  const parkingNavItems = [
    ['home', 'Inicio'],
  ];

  const navItems = isParkingModule ? parkingNavItems : defaultNavItems;

  return (
    <header className="site-header">
      <button className="site-brand" type="button" onClick={() => onNavigate('home')} aria-label="Ir al inicio">
        <BrandLogo />
      </button>
      <nav className="site-nav" aria-label="Navegación principal">
        {navItems.map(([value, label]) => (
          <button
            className={currentView === value ? 'active' : ''}
            key={value}
            type="button"
            onClick={() => onNavigate(value)}
          >
            {label}
          </button>
        ))}
        <button className="nav-login" type="button" onClick={isLoggedIn ? onSignOut : () => onShowAuth('login')}>
          {isLoggedIn ? 'Cerrar sesión' : 'Iniciar sesión'}
        </button>
      </nav>
    </header>
  );
}

function HomePage({
  filteredLots,
  query,
  onQueryChange,
  onRegisterParking,
  onSelectLot,
}) {
  return (
    <main className="home-page">
      <section className="home-map-section" aria-label="Mapa principal de parqueaderos">
        <div className="home-searchbar">
          <label className="search-field" htmlFor="home-search">
            <Search size={17} aria-hidden="true" />
            <input
              id="home-search"
              type="search"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder="Buscar parqueaderos por ubicación..."
            />
          </label>
          <button className="small-primary" type="button" onClick={() => filteredLots[0] && onSelectLot(filteredLots[0].id)}>
            Buscar
          </button>
          <button className="small-primary register-button" type="button" onClick={onRegisterParking}>
            Registrar mi parqueadero
          </button>
        </div>

        <GoogleMapsEmbed />
      </section>

      <section className="why-section" aria-labelledby="why-title">
        <h1 id="why-title">¿Por qué elegir ParkNow?</h1>
        <span className="section-rule" />
        <div className="benefit-grid">
          <Feature icon={<MapPin size={22} />} title="Ubicación Estratégica">
            Encuentra espacios cerca de tu destino final, eliminando caminatas innecesarias.
          </Feature>
          <Feature icon={<Clock3 size={22} />} title="Ahorro de Tiempo">
            Reserva tu espacio con antelación y olvida las vueltas buscando un lugar libre.
          </Feature>
          <Feature icon={<ShieldCheck size={22} />} title="Seguridad Garantizada">
            Solo trabajamos con operadores verificados que garantizan el cuidado de tu vehículo.
          </Feature>
        </div>
      </section>

      <section className="audience-grid" aria-label="Accesos principales">
        <ActionPanel tone="green" icon={<Car size={28} />} title="¿Necesitas parquear?">
          <p>Explora cientos de opciones en tiempo real y reserva tu cupo hoy mismo.</p>
          <button type="button" onClick={() => filteredLots[0] && onSelectLot(filteredLots[0].id)}>
            Busca tu lugar ahora
          </button>
        </ActionPanel>
        <ActionPanel tone="blue" icon={<LayoutDashboard size={28} />} title="¿Eres dueño de uno?">
          <p>Aumenta tu rentabilidad gestionando tus cupos a través de nuestra plataforma.</p>
          <button type="button" onClick={onRegisterParking}>
            Registra tu parqueadero
          </button>
        </ActionPanel>
      </section>
    </main>
  );
}

function GoogleMapsEmbed() {
  return (
    <div className="google-map-embed" aria-label="Mapa de Google Maps con parqueaderos en Ipiales">
      <iframe
        className="google-map-frame"
        src={googleMapsEmbedUrl}
        title="Parqueaderos en Ipiales"
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
      />
    </div>
  );
}

function Feature({ children, icon, title }) {
  return (
    <article className="feature">
      <span>{icon}</span>
      <h2>{title}</h2>
      <p>{children}</p>
    </article>
  );
}

function ActionPanel({ children, icon, title, tone }) {
  return (
    <article className={`action-panel action-panel--${tone}`}>
      <span className="action-icon">{icon}</span>
      <h2>{title}</h2>
      {children}
    </article>
  );
}

function AvailabilityPage({ parkingLot, slots, onOpenRouteMap }) {
  const occupied = parkingLot.totalSpaces - parkingLot.availableSpaces;

  return (
    <main className="availability-page">
      <section className="page-title-row">
        <div>
          <h1>{parkingLot.name}</h1>
          <p>
            <MapPin size={15} aria-hidden="true" />
            {parkingLot.address}
            <Phone size={15} aria-hidden="true" />
            {parkingLot.phone}
          </p>
        </div>
        <button className="direction-button" type="button" onClick={onOpenRouteMap}>
          <Navigation size={17} aria-hidden="true" />
          Como llegar
        </button>
      </section>

      <section className="metric-grid" aria-label="Resumen de disponibilidad">
        <MetricCard label="Puestos disponibles" value={parkingLot.availableSpaces} detail="+3 libres" />
        <MetricCard label="Puestos ocupados" value={occupied} detail="En uso" danger />
        <MetricCard label="Capacidad total" value={parkingLot.totalSpaces} detail="Lugares" />
        <MetricCard label="Nivel de ocupación" value={`${parkingLot.occupancyPercentage}%`} progress={parkingLot.occupancyPercentage} />
      </section>

      <section className="availability-layout">
        <article className="occupancy-panel">
          <div className="panel-title">
            <h2>Mapa de Ocupación</h2>
            <div className="legend">
              <span><i className="legend-dot available" />Libre</span>
              <span><i className="legend-dot occupied" />Ocupado</span>
            </div>
          </div>
          <SlotGrid slots={slots} readOnly />
        </article>

        <aside className="detail-sidebar">
          <InfoCard icon={<LayoutDashboard size={18} />} title="Tarifas actuales">
            <div className="rate-grid">
              <strong>Carro<span>$5.000/h</span></strong>
              <strong>Moto<span>$3.000/h</span></strong>
            </div>
          </InfoCard>

          <InfoCard icon={<Clock3 size={18} />} title="Horarios">
            <div className="schedule-row">
              <span>Lunes a Domingo</span>
              <strong>7:00 AM - 10:00 PM</strong>
            </div>
          </InfoCard>

          <div className="parking-photo-card">
            <img className="parking-photo strategic-parking-photo" src={strategicParkingPhoto} alt="Parqueadero en ubicación estratégica" />
            <span>
              <MapPin size={16} aria-hidden="true" />
              Ubicación Estratégica
            </span>
          </div>

          <div className="security-note">
            <Camera size={18} aria-hidden="true" />
            <div>
              <strong>Cámaras 24/7</strong>
              <p>Contamos con monitoreo de seguridad constante para tu tranquilidad.</p>
            </div>
          </div>
        </aside>
      </section>

    </main>
  );
}

function MetricCard({ danger = false, detail, label, progress, value }) {
  return (
    <article className="metric-card">
      <span>{label}</span>
      <strong className={danger ? 'danger' : ''}>{value}</strong>
      {progress === undefined ? <small>{detail}</small> : <i><b style={{ width: `${progress}%` }} /></i>}
    </article>
  );
}

function InfoCard({ children, icon, title }) {
  return (
    <article className="info-card">
      <h2>{icon}{title}</h2>
      {children}
    </article>
  );
}

function ParkingManagementPage({
  form,
  mode,
  slots,
  stats,
  selectedSlot,
  onEdit,
  onFormChange,
  onSave,
  onSelectSlot,
  onUpdateSlotStatus,
  onCloseSlotModal,
}) {
  if (mode === 'edit' || mode === 'register') {
    return <ParkingForm form={form} mode={mode} onCancel={onSave} onFormChange={onFormChange} onSave={onSave} />;
  }

  return (
    <main className="parking-page">
      <section className="parking-head">
        <div>
          <span>Estado de la solicitud:</span>
          <strong><Check size={14} aria-hidden="true" />Aceptada</strong>
        </div>
        <h1>Mi Parqueadero</h1>
        <button className="ghost-action" type="button" onClick={onEdit}>
          <Edit3 size={15} aria-hidden="true" />
          Editar
        </button>
      </section>

      <section className="manager-layout">
        <article className="manager-grid-card">
          <SlotGrid slots={slots} onSelectSlot={onSelectSlot} />
        </article>

        <div className="counter-grid">
          <CounterCard tone="free" label="Puestos disponibles" value={`${stats.available}/${slots.length}`} />
          <CounterCard tone="busy" label="Puestos ocupados" value={stats.occupied} />
        </div>

        <div className="parking-info-grid">
          <article>
            <h2>Tarifas</h2>
            <dl>
              <div><dt>Moto</dt><dd>{form.motoRate} / hora</dd></div>
              <div><dt>Carro</dt><dd>{form.carRate} / hora</dd></div>
            </dl>
          </article>
          <article>
            <h2>Horario</h2>
            <dl>
              <div><dt>Apertura</dt><dd>{form.opening}</dd></div>
              <div><dt>Cierre</dt><dd>{form.closing}</dd></div>
            </dl>
          </article>
        </div>
      </section>

      {selectedSlot && (
        <SlotStatusModal
          slot={selectedSlot}
          onClose={onCloseSlotModal}
          onUpdateSlotStatus={onUpdateSlotStatus}
        />
      )}
    </main>
  );
}

function ParkingForm({ form, mode, onCancel, onFormChange, onSave }) {
  return (
    <main className="parking-form-page">
      <section className="form-title-row">
        <h1>{mode === 'edit' ? 'Editar mi parqueadero' : 'Registrar mi parqueadero'}</h1>
        <button className="icon-button" type="button" onClick={onCancel} aria-label="Cerrar">
          <X size={21} aria-hidden="true" />
        </button>
      </section>

      <form className="parking-edit-form" onSubmit={(event) => {
        event.preventDefault();
        onSave();
      }}>
        <fieldset className="form-block form-block--wide">
          <legend><Info size={17} aria-hidden="true" />Información general</legend>
          <div className="form-two">
            <TextField label="Nombre del parqueadero" value={form.name} onChange={(value) => onFormChange('name', value)} />
            <TextField label="Capacidad total (puestos)" type="number" value={form.capacity} onChange={(value) => onFormChange('capacity', value)} />
          </div>
          <TextField label="Ubicación" value={form.address} onChange={(value) => onFormChange('address', value)} />
          <TextField label="Teléfono" value={form.phone} onChange={(value) => onFormChange('phone', value)} />
          <TextField label="Latitud" placeholder="Ej: 1.2136" value={form.latitude} onChange={(value) => onFormChange('latitude', value)} />
          <TextField label="Longitud" placeholder="Ej: -77.2811" value={form.longitude} onChange={(value) => onFormChange('longitude', value)} />
        </fieldset>

        <fieldset className="form-block">
          <legend><Car size={17} aria-hidden="true" />Tarifas</legend>
          <TextField label="Tarifa moto (hora)" value={form.motoRate} onChange={(value) => onFormChange('motoRate', value)} />
          <TextField label="Tarifa carro (hora)" value={form.carRate} onChange={(value) => onFormChange('carRate', value)} />
        </fieldset>

        <fieldset className="form-block">
          <legend><Clock3 size={17} aria-hidden="true" />Horario</legend>
          <TextField label="Hora de apertura" value={form.opening} onChange={(value) => onFormChange('opening', value)} />
          <TextField label="Hora de cierre" value={form.closing} onChange={(value) => onFormChange('closing', value)} />
        </fieldset>

        <fieldset className="form-block form-block--wide">
          <legend><ImagePlus size={17} aria-hidden="true" />Imagen</legend>
          <div className="image-uploader">
            <input
              accept="image/png,image/jpeg,image/webp"
              id="parking-image-input"
              style={{ display: 'none' }}
              type="file"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                const previewUrl = URL.createObjectURL(file);
                onFormChange('imagePreview', previewUrl);
                // TODO: cuando haya base de datos, aquí se sube el archivo a Supabase Storage
              }}
            />
            <div
              className="parking-photo"
              style={form.imagePreview ? {
                backgroundImage: `url(${form.imagePreview})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              } : {}}
            />
            <button
              type="button"
              onClick={() => document.getElementById('parking-image-input').click()}
            >
              <Edit3 size={14} aria-hidden="true" />
              {form.imagePreview ? 'Cambiar' : 'Añadir'}
            </button>
          </div>
        </fieldset>

        <div className="form-actions">
          <button className="outline-button" type="button" onClick={onCancel}>Cancelar</button>
          <button className="save-button" type="submit">Guardar cambios</button>
        </div>
      </form>
    </main>
  );
}

function TextField({ label, onChange, placeholder = '',  type = 'text', value }) {
  return (
    <label className="text-field">
      <span>{label}</span>
      <input type={type} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function CounterCard({ label, tone, value }) {
  return (
    <article className={`counter-card counter-card--${tone}`}>
      <Check size={17} aria-hidden="true" />
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}

function SlotGrid({ onSelectSlot, readOnly = false, slots }) {
  const rows = groupSlots(slots, 5);

  return (
    <div className="slot-map" aria-label="Matriz de puestos">
      {rows.map((row, rowIndex) => (
        <div className="slot-section" key={rowIndex}>
          {rows.length > 1 && <span className="slot-section-label">Sección {String.fromCharCode(65 + rowIndex)}</span>}
          <div className="slot-grid">
            {row.map((slot) => {
              const displayStatus = slot.status === 'available' ? 'available' : 'occupied';

              return (
                <button
                  className={`slot-cell slot-cell--${displayStatus}`}
                  disabled={readOnly}
                  key={slot.id}
                  type="button"
                  onClick={() => onSelectSlot?.(slot)}
                >
                  <strong>{slot.label}</strong>
                  <span>{displayStatus === 'available' ? 'Libre' : 'Ocupado'}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function SlotStatusModal({ onClose, onUpdateSlotStatus, slot }) {
  return (
    <div className="modal-backdrop" role="presentation">
      <section className="slot-modal" role="dialog" aria-modal="true" aria-labelledby="slot-modal-title">
        <button className="modal-close" type="button" onClick={onClose} aria-label="Cerrar">
          <X size={17} aria-hidden="true" />
        </button>
        <h2 id="slot-modal-title">Actualizar Estado</h2>
        <p>Seleccione el nuevo estado para el puesto de estacionamiento {slot.label}.</p>
        <button className="state-option state-option--available" type="button" onClick={() => onUpdateSlotStatus('available')}>
          Disponible
        </button>
        <button className="state-option state-option--occupied" type="button" onClick={() => onUpdateSlotStatus('occupied')}>
          Ocupado
        </button>
      </section>
    </div>
  );
}

function SuperAdminPage({
  activeTab,
  detailRequest,
  isRefreshingRequests,
  requests,
  users,
  onBackToList,
  onDeleteRequest,
  onRefreshRequests,
  onSelectRequest,
  onSetTab,
  onSignOut,
  onUpdateRequestStatus,
}) {
  if (detailRequest) {
    function resolveRequest(status) {
      onUpdateRequestStatus(detailRequest.id, status);
      onBackToList();
      onSetTab('requests');
    }

    return (
      <main className="super-page super-page--detail">
        <SuperSidebar activeTab={activeTab} onSetTab={onSetTab} />
        <section className="request-detail">
          <div className="detail-header">
            <h1>Detalles de la Solicitud</h1>
            <button className="super-close-button" type="button" onClick={onBackToList} aria-label="Volver a aprobación de parqueaderos">
              <X size={28} aria-hidden="true" />
            </button>
          </div>
          <div className="detail-card">
            <img className="detail-photo" src={parkingDetailPhoto} alt="Parqueadero" />
            <DetailGroup icon={<UserRound size={17} />} title="Información del dueño">
              <KeyValue label="Nombre" value={detailRequest.owner} />
              <KeyValue label="Teléfono" value={detailRequest.phone} />
              <KeyValue label="Correo" value={detailRequest.email} />
            </DetailGroup>
            <DetailGroup icon={<MapPin size={17} />} title="Datos del sitio">
              <KeyValue label="Capacidad" value={detailRequest.capacity} />
              <KeyValue label="Ubicación exacta" value={`${detailRequest.address}, Gran Plaza Ipiales`} />
            </DetailGroup>
            <div className="detail-actions">
              <button className="approve-button" type="button" onClick={() => resolveRequest('aprobado')}>
                <Check size={16} aria-hidden="true" />
                Aprobar
              </button>
              <button className="reject-button" type="button" onClick={() => resolveRequest('rechazado')}>
                <X size={16} aria-hidden="true" />
                Rechazar
              </button>
            </div>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="super-page">
      <SuperSidebar activeTab={activeTab} onSetTab={onSetTab} />
      <section className="super-content">
        <div className="super-title">
          <h1>Aprobación de Parqueaderos</h1>
          <button className="super-logout-button" type="button" onClick={onSignOut}>
            Cerrar sesión
          </button>
        </div>

        {activeTab === 'requests' ? (
          <RequestsAdmin
            isRefreshingRequests={isRefreshingRequests}
            requests={requests}
            onDeleteRequest={onDeleteRequest}
            onRefreshRequests={onRefreshRequests}
            onSelectRequest={onSelectRequest}
            onUpdateRequestStatus={onUpdateRequestStatus}
          />
        ) : (
          <UsersAdmin users={users} />
        )}
      </section>
    </main>
  );
}

function SuperSidebar({ activeTab, onSetTab }) {
  return (
    <aside className="super-sidebar">
      <BrandLogo compact />
      <button className={activeTab === 'requests' ? 'active' : ''} type="button" onClick={() => onSetTab('requests')}>
        <LayoutDashboard size={19} aria-hidden="true" />
        Solicitudes
      </button>
      <button className={activeTab === 'users' ? 'active' : ''} type="button" onClick={() => onSetTab('users')}>
        <UsersRound size={19} aria-hidden="true" />
        Usuarios
      </button>
    </aside>
  );
}

function RequestsAdmin({
  isRefreshingRequests,
  requests,
  onDeleteRequest,
  onRefreshRequests,
  onSelectRequest,
  onUpdateRequestStatus,
}) {
  const [currentPage, setCurrentPage] = useState(1);
  const orderedRequests = useMemo(() => sortParkingRequests(requests), [requests]);
  const pendingCount = requests.filter((request) => request.status === 'pendiente').length;
  const totalPages = Math.max(Math.ceil(orderedRequests.length / REQUESTS_PER_PAGE), 1);
  const safePage = Math.min(currentPage, totalPages);
  const visibleRequests = orderedRequests.slice((safePage - 1) * REQUESTS_PER_PAGE, safePage * REQUESTS_PER_PAGE);

  function goToPage(nextPage) {
    setCurrentPage(Math.min(Math.max(nextPage, 1), totalPages));
  }

  return (
    <>
      <article className="pending-card">
        <span>Total pendientes</span>
        <strong>{pendingCount}</strong>
        <small>{pendingCount === 1 ? '1 pendiente' : `${pendingCount} pendientes`}</small>
      </article>

      <section className="admin-table-card">
        <div className="table-toolbar">
          <h2>Solicitudes</h2>
          <button type="button" onClick={onRefreshRequests} disabled={isRefreshingRequests}>
            <RefreshCw size={16} aria-hidden="true" />
            Actualizar
          </button>
        </div>
        <div className="admin-table" role="table" aria-label="Solicitudes de parqueaderos">
          <div className="admin-row admin-row--head" role="row">
            <span>Nombre del parqueadero</span>
            <span>Dirección</span>
            <span>Horario</span>
            <span>Estado</span>
            <span>Fecha</span>
            <span>Acciones</span>
          </div>
          {visibleRequests.map((request) => (
            <div className="admin-row" role="row" key={request.id}>
              <strong>{request.name}</strong>
              <span>{request.address}</span>
              <span>{request.schedule}</span>
              <StatusPill status={request.status} />
              <span>{request.date}</span>
              <span className="row-actions">
                {request.status === 'pendiente' && (
                  <>
                    <button type="button" aria-label="Aprobar" onClick={() => onUpdateRequestStatus(request.id, 'aprobado')}>
                      <Check size={17} aria-hidden="true" />
                    </button>
                    <button type="button" aria-label="Rechazar" onClick={() => onUpdateRequestStatus(request.id, 'rechazado')}>
                      <X size={17} aria-hidden="true" />
                    </button>
                  </>
                )}
                <button type="button" aria-label="Ver detalles" onClick={() => onSelectRequest(request)}>
                  <Eye size={17} aria-hidden="true" />
                </button>
                <button type="button" aria-label="Eliminar" onClick={() => onDeleteRequest(request.id)}>
                  <Trash2 size={17} aria-hidden="true" />
                </button>
              </span>
            </div>
          ))}
        </div>
        <div className="pager" aria-label="Paginación de solicitudes">
          <button type="button" onClick={() => goToPage(safePage - 1)} disabled={safePage === 1} aria-label="Página anterior">
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
            <button
              className={safePage === page ? 'active' : ''}
              type="button"
              key={page}
              onClick={() => goToPage(page)}
              aria-label={`Página ${page}`}
              aria-current={safePage === page ? 'page' : undefined}
            >
              {page}
            </button>
          ))}
          <button type="button" onClick={() => goToPage(safePage + 1)} disabled={safePage === totalPages} aria-label="Página siguiente">
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      </section>
    </>
  );
}

function UsersAdmin({ users }) {
  const usersPerPage = USERS_PER_PAGE;
  const [currentPage, setCurrentPage] = useState(1);
  const [visibleDateEmail, setVisibleDateEmail] = useState(null);
  const totalPages = Math.max(Math.ceil(users.length / usersPerPage), 1);
  const safePage = Math.min(currentPage, totalPages);
  const pageUsers = users.slice((safePage - 1) * usersPerPage, safePage * usersPerPage);

  function goToPage(nextPage) {
    setCurrentPage(Math.min(Math.max(nextPage, 1), totalPages));
    setVisibleDateEmail(null);
  }

  return (
    <section className="users-card">
      <div className="users-title">
        <BrandLogo compact />
        <div>
          <h1>Usuarios registrados</h1>
          <p>Listado de todos los usuarios registrados en ParkNow.</p>
        </div>
      </div>
      <div className="users-table">
        <div className="users-row users-row--head"><span>Nombre de usuario</span><span>Correo electrónico</span><span /></div>
        {pageUsers.map((user) => (
          <div className="users-row" key={user.email}>
            <span><UserRound size={17} aria-hidden="true" />{user.name}</span>
            <span>{user.email}</span>
            <span className="registration-cell">
              <button
                className="calendar-button"
                type="button"
                onClick={() => setVisibleDateEmail((currentEmail) => (currentEmail === user.email ? null : user.email))}
                aria-label={`Ver fecha de registro de ${user.name}`}
              >
                <CalendarDays size={16} aria-hidden="true" />
              </button>
              {visibleDateEmail === user.email && <small>{user.registeredAt}</small>}
            </span>
          </div>
        ))}
      </div>
      <div className="pager users-pager" aria-label="Paginación de usuarios">
        <button type="button" onClick={() => goToPage(safePage - 1)} disabled={safePage === 1} aria-label="Página anterior">
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
        {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
          <button
            className={safePage === page ? 'active' : ''}
            type="button"
            key={page}
            onClick={() => goToPage(page)}
            aria-label={`Página ${page}`}
            aria-current={safePage === page ? 'page' : undefined}
          >
            {page}
          </button>
        ))}
        <button type="button" onClick={() => goToPage(safePage + 1)} disabled={safePage === totalPages} aria-label="Página siguiente">
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}

function DetailGroup({ children, icon, title }) {
  return (
    <section className="detail-group">
      <h2>{icon}{title}</h2>
      <div>{children}</div>
    </section>
  );
}

function KeyValue({ label, value }) {
  return (
    <p>
      <span>{label}:</span>
      <strong>{value}</strong>
    </p>
  );
}

function StatusPill({ status }) {
  return <span className={`status-pill status-pill--${status}`}>{status}</span>;
}

function RouteMapModal({ onClose, parkingLots, selectedLot }) {
  return (
    <div className="modal-backdrop map-modal-backdrop" role="presentation">
      <section className="route-map-modal" role="dialog" aria-modal="true" aria-label="Mapa de ruta">
        <div className="map-floating-label">
          <strong>P</strong>
          <span>Ipiales<small>Terminal Ecosystem</small></span>
        </div>
        <button className="map-close" type="button" onClick={onClose} aria-label="Cerrar">
          <X size={22} aria-hidden="true" />
        </button>
        <InteractiveMap lots={parkingLots} selectedLot={selectedLot} muted variant="modal" onSelectLot={() => {}} />
        <div className="map-zoom"><button type="button">+</button><button type="button">-</button></div>
      </section>
    </div>
  );
}

function InteractiveMap({ lots, muted = false, onSelectLot, selectedLot, variant }) {
  return (
    <div className={`interactive-map interactive-map--${variant} ${muted ? 'interactive-map--muted' : ''}`}>
      <span className="map-road map-road--a" />
      <span className="map-road map-road--b" />
      <span className="map-road map-road--c" />
      <span className="map-zone map-zone--center">Ipiales</span>
      <span className="map-zone map-zone--north">BR. Obrero</span>
      <span className="map-zone map-zone--east">BR. Centenario</span>
      {lots.map((lot, index) => {
        const meta = getStatusMeta(lot.status);
        const position = mapPositions[index % mapPositions.length];

        return (
          <button
            className={`map-pin map-pin--${lot.status} ${selectedLot?.id === lot.id ? 'active' : ''}`}
            key={lot.id}
            style={{ '--pin-color': meta.color, '--pin-x': `${position.x}%`, '--pin-y': `${position.y}%` }}
            type="button"
            onClick={() => onSelectLot?.(lot.id)}
            title={`${lot.name}: ${meta.label}`}
          >
            <MapPin size={variant === 'home' ? 25 : 20} aria-hidden="true" />
            <span>{lot.availableSpaces}</span>
          </button>
        );
      })}
    </div>
  );
}

function SiteFooter() {
  return (
    <footer className="site-footer">
      <BrandLogo compact />
      <p>2026 ParkNow. Todos los derechos reservados</p>
      <p>Diseño y desarrollo: RosaMaria Munoz, Damarys Revelo, Erika Pinchao, Jonathan Ordonez, Nikolas Mutis</p>
      <p>Contáctanos: 3147799126</p>
    </footer>
  );
}

function sortParkingRequests(requests) {
  return [...requests].sort((firstRequest, secondRequest) => {
    const statusDifference =
      getRequestStatusRank(firstRequest.status) - getRequestStatusRank(secondRequest.status);

    if (statusDifference !== 0) return statusDifference;

    return getRequestTimestamp(firstRequest) - getRequestTimestamp(secondRequest);
  });
}

function upsertRequest(requests, nextRequest) {
  const exists = requests.some((request) => request.id === nextRequest.id);

  if (exists) {
    return requests.map((request) => (request.id === nextRequest.id ? { ...request, ...nextRequest } : request));
  }

  return [nextRequest, ...requests];
}

function getRequestStatusRank(status) {
  return requestStatusOrder[status] ?? requestStatusOrder.aprobado;
}

function getRequestTimestamp(request) {
  const parsedDate = Date.parse(request.createdAt ?? request.updatedAt ?? request.date);
  return Number.isNaN(parsedDate) ? 0 : parsedDate;
}

function filterParkingLots(parkingLots, query) {
  const term = query.trim().toLowerCase();
  if (!term) return parkingLots;
  return parkingLots.filter((lot) =>
    [lot.name, lot.address, lot.zone].some((value) => value.toLowerCase().includes(term)),
  );
}

function createSlots(total, occupiedIndexes = new Set()) {
  return Array.from({ length: total }, (_, index) => ({
    id: index + 1,
    label: getSlotLabel(index),
    status: occupiedIndexes.has(index) ? 'occupied' : 'available',
  }));
}

function resizeSlots(currentSlots, total) {
  return Array.from({ length: total }, (_, index) => ({
    ...(currentSlots[index] ?? { status: 'available' }),
    id: index + 1,
    label: getSlotLabel(index),
  }));
}

function getSlotLabel(index) {
  const row = Math.floor(index / 5);
  const column = (index % 5) + 1;
  return `${String.fromCharCode(65 + row)}${column}`;
}

function groupSlots(slots, size) {
  const groups = [];
  for (let index = 0; index < slots.length; index += size) {
    groups.push(slots.slice(index, index + size));
  }
  return groups;
}

function getSlotStats(slots) {
  const available = slots.filter((slot) => slot.status === 'available').length;
  const occupied = slots.length - available;
  return { available, occupied };
}

function clampCapacity(value) {
  const parsedValue = Number(value);
  if (!Number.isFinite(parsedValue)) return 1;
  return Math.min(Math.max(Math.round(parsedValue), 1), 150);
}

export default App;
