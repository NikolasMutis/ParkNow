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
import { useEffect, useMemo, useRef, useState } from 'react';
import BrandLogo from './components/BrandLogo.jsx';
import AuthPanel from './components/AuthPanel.jsx';
import ParkingLocationPicker from './components/ParkingLocationPicker.jsx';
import parkingDetailPhoto from './assets/parqueadero.jpg';
import strategicParkingPhoto from '../Diseño/Parqueaderos/parqueadero 1.png';
import { mockParkingLots } from './data/mockParkingLots.js';
import PriceSelector from './components/PriceSelector.jsx';
import ParkingMap from './components/ParkingMap.jsx';
import {
  deleteParkingLot,
  getAdminParkingRequests,
  getCurrentProfile,
  getMyParkingLots,
  getParkingSpaces,
  getPublicParkingLots,
  getRegisteredUsers,
  signOutCurrentUser,
  updateParkingApprovalStatus,
  updateParkingSpaceStatus,
  uploadParkingImage,
  upsertParkingLot,
} from './services/parkingService.js';
import { getStatusMeta, normalizeParkingLot } from './utils/availability.js';

const REQUESTS_PER_PAGE = 3;
const USERS_PER_PAGE = 3;
const PARKING_NAME_MAX_LENGTH = 100;
const PARKING_ADDRESS_MAX_LENGTH = 150;
const PARKING_MIN_TEXT_LENGTH = 3;
const PARKING_PHONE_LENGTH = 10;
const MAX_LENGTH_MESSAGE = 'Has alcanzado el límite máximo de caracteres.';
const PARKING_NAME_MIN_LENGTH_MESSAGE = 'El nombre del parqueadero debe tener al menos 3 caracteres.';
const PARKING_ADDRESS_MIN_LENGTH_MESSAGE = 'La dirección debe tener al menos 3 caracteres.';
const PARKING_PHONE_MESSAGE = 'El número de teléfono debe tener 10 dígitos y comenzar con 3.';
const PARKING_IMAGE_MESSAGE = 'Por favor agrega una foto del parqueadero antes de guardar.';
const requestStatusOrder = {
  pendiente: 0,
  rechazado: 1,
  aprobado: 2,
};

const parkingCategoryRates = {
  A: {
    label: 'Categoría A',
    tooltip: 'Estructura especializada. Ejemplo: sótanos y edificios.',
    rates: {
      carInitialRate: { defaultValue: 4000, min: 1000, max: 4000 },
      carAdditionalRate: { defaultValue: 3000, min: 1000, max: 3000 },
      carDailyRate: { defaultValue: 12000, min: 1000, max: 12000 },
      motoInitialRate: { defaultValue: 2500, min: 1000, max: 2500 },
      motoAdditionalRate: { defaultValue: 1500, min: 1000, max: 1500 },
      motoDailyRate: { defaultValue: 9000, min: 1000, max: 9000 },
    },
  },
  B: {
    label: 'Categoría B',
    tooltip: 'Predio abierto diseñado para la prestación del servicio de parqueadero.',
    rates: {
      carInitialRate: { defaultValue: 3500, min: 1000, max: 3500 },
      carAdditionalRate: { defaultValue: 2500, min: 1000, max: 2500 },
      carDailyRate: { defaultValue: 11000, min: 1000, max: 11000 },
      motoInitialRate: { defaultValue: 2200, min: 1000, max: 2200 },
      motoAdditionalRate: { defaultValue: 1200, min: 500, max: 1200 },
      motoDailyRate: { defaultValue: 8000, min: 1000, max: 8000 },
    },
  },
  C: {
    label: 'Categoría C',
    tooltip: 'Terreno sin construcción ubicado en áreas periféricas.',
    rates: {
      carInitialRate: { defaultValue: 2000, min: 1000, max: 2000 },
      carDailyRate: { defaultValue: 10000, min: 1000, max: 10000 },
      motoInitialRate: { defaultValue: 1000, min: 500, max: 1000 },
      motoDailyRate: { defaultValue: 7000, min: 1000, max: 7000 },
    },
  },
};

const carRateFields = [
  { key: 'carInitialRate', label: 'Hora Inicial' },
  { key: 'carAdditionalRate', label: 'Hora Adicional' },
  { key: 'carDailyRate', label: '24 Horas' },
];

const motoRateFields = [
  { key: 'motoInitialRate', label: 'Hora Inicial' },
  { key: 'motoAdditionalRate', label: 'Hora Adicional' },
  { key: 'motoDailyRate', label: '24 Horas' },
];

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
  name:'',
  capacity: '',
  address: '',
  phone: '',
  latitude: '',
  longitude: '',
  parkingCategory: '',
  motoRate: '',
  carRate: '',
  carInitialRate: '',
  carAdditionalRate: '',
  carDailyRate: '',
  motoInitialRate: '',
  motoAdditionalRate: '',
  motoDailyRate: '',
  opening: '',
  closing: '',
  tariffNotice: '',
  imagePreview: null, 
  imageUrl:'',
  imageFile: null,
};

const initialRequests = [];
const initialUsers = [];

function App() {
  const [view, setView] = useState('home');
  const [authMode, setAuthMode] = useState('login');
  const [query, setQuery] = useState('');
  const [selectedLotId, setSelectedLotId] = useState('demo-norte');
  const [isRouteMapOpen, setIsRouteMapOpen] = useState(false);
  const [parkingLots, setParkingLots] = useState(() => mockParkingLots.map(normalizeParkingLot));
  const [slots, setSlots] = useState(initialSlots);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [adminMode, setAdminMode] = useState('overview');
  const [parkingForm, setParkingForm] = useState(initialParkingForm);
  const [requests, setRequests] = useState(initialRequests);
  const [users, setUsers] = useState(initialUsers);
  const [isRefreshingRequests, setIsRefreshingRequests] = useState(false);
  const [adminTab, setAdminTab] = useState('requests');
  const [detailRequest, setDetailRequest] = useState(null);
  const [currentProfile, setCurrentProfile] = useState(null);
  const [authRedirect, setAuthRedirect] = useState(null);

  const selectedLot = parkingLots.find((lot) => lot.id === selectedLotId) ?? parkingLots[0];
  const filteredLots = useMemo(() => filterParkingLots(parkingLots, query), [parkingLots, query]);
  const slotStats = getSlotStats(slots);

  useEffect(() => {
    let isMounted = true;

    async function loadInitialData() {
      await refreshPublicParkingLots();

      try {
        const profile = await getCurrentProfile();
        if (!isMounted || !profile) return;

        setCurrentProfile(profile);
        if (profile.role === 'superadministrador') {
          await loadSuperAdminData();
          return;
        }

        await loadAdminParkingData(false);
      } catch (error) {
        console.warn('No hay sesion activa de Supabase.', error);
      }
    }

    loadInitialData();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (view !== 'availability' || !selectedLot) return undefined;

    let isMounted = true;

    async function loadSelectedParkingSpaces() {
      if (isLocalRecordId(selectedLot.id)) {
        setSlots(createSlotsFromParkingLot(selectedLot));
        return;
      }

      try {
        const nextSlots = await getParkingSpaces(selectedLot.id);
        if (isMounted) {
          setSlots(nextSlots.length > 0 ? nextSlots : createSlotsFromParkingLot(selectedLot));
        }
      } catch (error) {
        console.warn('No fue posible cargar los puestos del parqueadero.', error);
        if (isMounted) setSlots(createSlotsFromParkingLot(selectedLot));
      }
    }

    loadSelectedParkingSpaces();

    return () => {
      isMounted = false;
    };
  }, [selectedLot?.id, view]);

  function showAuth(mode, redirect = null) {
    setAuthMode(mode);
    setAuthRedirect(redirect);
    setView('auth');
  }

  async function refreshPublicParkingLots() {
    try {
      const nextLots = await getPublicParkingLots();
      const normalizedLots = nextLots.map(normalizeParkingLot);

      if (normalizedLots.length === 0) return;

      setParkingLots(normalizedLots);
      setSelectedLotId((currentLotId) =>
        normalizedLots.some((lot) => lot.id === currentLotId) ? currentLotId : normalizedLots[0].id,
      );
    } catch (error) {
      console.warn('No fue posible cargar parqueaderos publicos desde Supabase.', error);
    }
  }

  async function loadAdminParkingData(shouldOpenPanel = true) {
    try {
      const myParkingLots = await getMyParkingLots();
      const myParkingLot = myParkingLots[0];

      if (!myParkingLot) {
        setParkingForm(initialParkingForm);
        setSlots(initialSlots);
        setAdminMode('register');
        if (shouldOpenPanel) setView('parking');
        return;
      }

      const normalizedLot = normalizeParkingLot(myParkingLot);
      const nextSlots = await getParkingSpaces(normalizedLot.id);
      setParkingForm(toParkingForm(normalizedLot));
      setSlots(nextSlots.length > 0 ? nextSlots : createSlotsFromParkingLot(normalizedLot));
      setAdminMode('overview');
      if (shouldOpenPanel) setView('parking');
    } catch (error) {
      console.warn('No fue posible cargar el parqueadero del administrador.', error);
      if (shouldOpenPanel) showAuth('login');
    }
  }

  async function loadSuperAdminData() {
    setIsRefreshingRequests(true);
    try {
      const [nextRequests, nextUsers] = await Promise.all([
        getAdminParkingRequests(),
        getRegisteredUsers(),
      ]);

      setRequests(nextRequests);
      setUsers(nextUsers);
    } catch (error) {
      console.warn('No fue posible cargar datos del superadministrador.', error);
    } finally {
      setIsRefreshingRequests(false);
    }
  }

  async function handleAuthSuccess({ profile }) {
    const nextProfile = profile ?? await getCurrentProfile();
    if (!nextProfile) return;

    setCurrentProfile(nextProfile);

    if (nextProfile.role === 'superadministrador') {
      setDetailRequest(null);
      setAdminTab('requests');
      await loadSuperAdminData();
      setView('superadmin');
      setAuthRedirect(null);
      return;
    }

    if (authRedirect === 'parking-registration') {
      setAuthRedirect(null);
      await loadAdminParkingData(true);
      return;
    }

    await loadAdminParkingData(true);

    await loadAdminParkingData(true);
    setAuthRedirect(null);
  }

  async function handleSuperAdminLogin({ profile }) {
    setCurrentProfile(profile ?? null);
    setDetailRequest(null);
    setAdminTab('requests');
    await loadSuperAdminData();
    setView('superadmin');
    setAuthRedirect(null);
  }

  async function handleSignOut() {
    try {
      await signOutCurrentUser();
    } catch (error) {
      console.warn('No fue posible cerrar la sesion de Supabase.', error);
    }

    setCurrentProfile(null);
    setAuthRedirect(null);
    setDetailRequest(null);
    setAdminMode('overview');
    setView('home');
  }

  async function handleRegisterParkingAccess() {
    if (!currentProfile) {
      showAuth('login', 'parking-registration');
      return;
    }

    if (currentProfile.role === 'superadministrador') {
      setDetailRequest(null);
      setAdminTab('requests');
      await loadSuperAdminData();
      setView('superadmin');
      return;
    }

    await loadAdminParkingData(true);
  }

  function updateParkingForm(field, value) {
    if (field === 'capacity') {
      const nextCapacity = clampCapacity(value);
      setParkingForm((currentForm) => ({
        ...currentForm,
        capacity: nextCapacity,
        totalSpaces: nextCapacity,
        availableSpaces: Math.min(currentForm.availableSpaces ?? nextCapacity, nextCapacity),
      }));
      setSlots((currentSlots) => resizeSlots(currentSlots, nextCapacity));
      return;
    }

    if (field === 'parkingCategory') {
      const category = parkingCategoryRates[value];
      setParkingForm((currentForm) => {
        if (!category) return { ...currentForm, parkingCategory: value, tariffNotice: '' };

        return {
          ...currentForm,
          parkingCategory: value,
          carInitialRate: category.rates.carInitialRate.defaultValue,
          carAdditionalRate: category.rates.carAdditionalRate?.defaultValue ?? '',
          carDailyRate: category.rates.carDailyRate.defaultValue,
          motoInitialRate: category.rates.motoInitialRate.defaultValue,
          motoAdditionalRate: category.rates.motoAdditionalRate?.defaultValue ?? '',
          motoDailyRate: category.rates.motoDailyRate.defaultValue,
          carRate: category.rates.carInitialRate.defaultValue,
          motoRate: category.rates.motoInitialRate.defaultValue,
          tariffNotice: 'Tarifas cargadas automáticamente según la categoría seleccionada.',
        };
      });
      return;
    }

    if (isTariffField(field)) {
      setParkingForm((currentForm) => {
        const constraints = getTariffConstraints(currentForm.parkingCategory, field);
        const numericValue = normalizeNumericInput(value);
        let nextValue = numericValue;
        let tariffNotice = currentForm.tariffNotice;

        if (constraints && numericValue !== '' && Number(numericValue) > constraints.max) {
          nextValue = constraints.max;
          tariffNotice = 'El valor excede el límite máximo permitido para esta categoría.';
        } else if (constraints && numericValue !== '' && Number(numericValue) < constraints.min) {
          tariffNotice = 'El valor ingresado es inferior al mínimo permitido.';
        }

        const nextForm = { ...currentForm, [field]: nextValue, tariffNotice };
        if (field === 'carInitialRate') nextForm.carRate = nextValue;
        if (field === 'motoInitialRate') nextForm.motoRate = nextValue;
        return nextForm;
      });
      return;
    }

    setParkingForm((currentForm) => ({ ...currentForm, [field]: value }));
  }

  function updateParkingLocation(latitude, longitude) {
    setParkingForm((currentForm) => ({
      ...currentForm,
      latitude,
      longitude,
    }));
  }

  async function handleSaveParkingLot() {
    const { name, address, phone, capacity, parkingCategory, opening, closing, imageUrl, imagePreview, imageFile } = parkingForm;
    if (!name || !address || !phone || !capacity || !parkingCategory || !opening || !closing) {
      window.alert('Por favor completa todos los campos obligatorios antes de guardar.');
      return;
    }
    const tariffValidation = validateTariffs(parkingForm);
    if (tariffValidation) {
      window.alert(tariffValidation);
      return;
    }
    if (!imageUrl && !imagePreview) {
      window.alert(PARKING_IMAGE_MESSAGE);
      return;
    }

    try {
      const { imageFile: _, imagePreview: __, ...cleanForm } = parkingForm;
      const basePayload = {
        ...cleanForm,
        availableSpaces: getSlotStats(slots).available,
      };
      let savedParkingLot = await upsertParkingLot(basePayload);

      if (imageFile) {
        const uploadFolderId = savedParkingLot.id || parkingForm.id;
        const publicUrl = await uploadParkingImage(imageFile, uploadFolderId);
        savedParkingLot = await upsertParkingLot({ ...basePayload, id: uploadFolderId, imageUrl: publicUrl });
      }

      const normalizedLot = normalizeParkingLot(savedParkingLot);
      const nextSlots = await getParkingSpaces(normalizedLot.id);

      setParkingForm(toParkingForm(normalizedLot));
      setSlots(nextSlots.length > 0 ? nextSlots : createSlotsFromParkingLot(normalizedLot));
      setAdminMode('overview');
      await refreshPublicParkingLots();
    } catch (error) {
      window.alert(error.message);
    }
  }

  async function updateSlotStatus(status) {
    if (!selectedSlot) return;

    try {
      const updatedSlot = isLocalRecordId(selectedSlot.id)
        ? { ...selectedSlot, status }
        : await updateParkingSpaceStatus(selectedSlot.id, status);

      const nextSlots = slots.map((slot) =>
        slot.id === selectedSlot.id ? { ...slot, ...updatedSlot, status } : slot,
      );

      setSlots(nextSlots);
      setParkingForm((currentForm) => ({
        ...currentForm,
        availableSpaces: getSlotStats(nextSlots).available,
      }));
    } catch (error) {
      window.alert(error.message);
    }

    setSelectedSlot(null);
  }

  async function refreshRequests() {
    setIsRefreshingRequests(true);

    try {
      const nextRequests = await getAdminParkingRequests();
      setRequests(sortParkingRequests(nextRequests));
    } catch (error) {
      console.warn('No fue posible actualizar las solicitudes.', error);
    } finally {
      setIsRefreshingRequests(false);
    }
  }

  async function updateRequestStatus(requestId, status) {
    try {
      if (!isLocalRecordId(requestId)) {
        await updateParkingApprovalStatus(requestId, status);
      }

      setRequests((currentRequests) =>
        sortParkingRequests(currentRequests.map((request) => (request.id === requestId ? { ...request, status } : request))),
      );
      setDetailRequest((currentRequest) =>
        currentRequest?.id === requestId ? { ...currentRequest, status } : currentRequest,
      );
      await refreshPublicParkingLots();
    } catch (error) {
      window.alert(error.message);
    }
  }

  async function handleDeleteRequest(requestId) {
    try {
      if (!isLocalRecordId(requestId)) {
        await deleteParkingLot(requestId);
      }

      setRequests((currentRequests) => currentRequests.filter((request) => request.id !== requestId));
      setDetailRequest((currentRequest) => (currentRequest?.id === requestId ? null : currentRequest));
      await refreshPublicParkingLots();
    } catch (error) {
      window.alert(error.message);
    }
  }

  if (view === 'auth') {
    return (
      <AuthPanel
        initialMode={authMode}
        onAuthSuccess={handleAuthSuccess}
        onClose={() => {
          setAuthRedirect(null);
          setView('home');
        }}
        onSuperAdminLogin={handleSuperAdminLogin}
      />
    );
  }

  return (
    <div className="app-shell">
      {view !== 'superadmin' && (
        <SiteHeader
          currentView={view}
          isLoggedIn={Boolean(currentProfile)}
          onNavigate={setView}
          onShowAuth={showAuth}
          onSignOut={handleSignOut}
        />
      )}

      {view === 'home' && (
        <HomePage
          filteredLots={filteredLots}
          isLoggedIn={Boolean(currentProfile)}
          query={query}
          onQueryChange={setQuery}
          onRegisterParking={handleRegisterParkingAccess}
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
          onCancel={() => setAdminMode('overview')}
          onFormChange={updateParkingForm}
          onLocationChange={updateParkingLocation}
          onSave={handleSaveParkingLot}
          onSelectSlot={setSelectedSlot}
          onUpdateSlotStatus={updateSlotStatus}
          onCloseSlotModal={() => setSelectedSlot(null)}
          onGoHome={() => setView('home')}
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
          onDeleteRequest={handleDeleteRequest}
          onRefreshRequests={refreshRequests}
          onSelectRequest={setDetailRequest}
          onSetTab={setAdminTab}
          onSignOut={handleSignOut}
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
  const navItems = [['home', 'Inicio']];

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
  isLoggedIn,
  query,
  onQueryChange,
  onRegisterParking,
  onSelectLot,
}) {
  const [searchMessage, setSearchMessage] = useState('');
  const mapSectionRef = useRef(null);

  function scrollToMapSection() {
    mapSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  }

  function handleSearch() {
    if (!query.trim()) {
      setSearchMessage('Ingresa el nombre, dirección o zona del parqueadero antes de buscar.');
      return;
    }

    if (filteredLots.length === 0) {
      setSearchMessage('No encontramos ese parqueadero registrado en la plataforma.');
      return;
    }

    setSearchMessage('');
    onSelectLot(filteredLots[0].id);
  }

  function handleQueryChange(value) {
    setSearchMessage('');
    onQueryChange(value);
  }

  return (
    <main className="home-page">
      <section
        className="home-map-section"
        id="home-map"
        ref={mapSectionRef}
        aria-label="Mapa principal de parqueaderos"
      >
        <div className="home-searchbar">
          <label className="search-field" htmlFor="home-search">
            <Search size={17} aria-hidden="true" />
            <input
              id="home-search"
              type="search"
              value={query}
              onChange={(event) => handleQueryChange(event.target.value)}
              placeholder="Buscar parqueaderos por ubicación..."
            />
          </label>
          <button className="small-primary" type="button" onClick={handleSearch}>
            Buscar
          </button>
          <button className="small-primary register-button" type="button" onClick={onRegisterParking}>
            {isLoggedIn ? 'Mi parqueadero' : 'Registrar mi parqueadero'}
          </button>
        </div>
        {searchMessage && (
          <p className="home-search-message" role="status">
            {searchMessage}
          </p>
        )}

        <ParkingMap parkingLots={filteredLots} onSelectLot={onSelectLot} height={430} />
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
          <button type="button" onClick={scrollToMapSection}>
            Buscar tu lugar ahora
          </button>
        </ActionPanel>
        <ActionPanel tone="blue" icon={<LayoutDashboard size={28} />} title="¿Eres dueño de uno?">
          <p>Aumenta tu rentabilidad gestionando tus cupos a través de nuestra plataforma.</p>
          <button type="button" onClick={onRegisterParking}>
            {isLoggedIn ? 'Mi parqueadero' : 'Registra tu parqueadero'}
          </button>
        </ActionPanel>
      </section>
    </main>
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
  const scheduleLabel = getParkingSchedule(parkingLot);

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
            <VisualParkingRates parkingLot={parkingLot} />
          </InfoCard>

          <InfoCard icon={<Clock3 size={18} />} title="Horarios">
            <div className="schedule-row">
              <span>Lunes a Domingo</span>
              <strong>{scheduleLabel}</strong>
            </div>
          </InfoCard>

          <div className="parking-photo-card">
            <img
              className="parking-photo strategic-parking-photo"
              src={getParkingImageSrc(parkingLot, strategicParkingPhoto)}
              alt={`Imagen de ${parkingLot.name}`}
              onError={(event) => {
                event.currentTarget.onerror = null;
                event.currentTarget.src = strategicParkingPhoto;
              }}
            />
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

function TariffDetails({ carRows, motoRows }) {
  return (
    <div className="tariff-details">
      <TariffGroup rows={carRows} title="Tarifa Carros" />
      <TariffGroup rows={motoRows} title="Tarifa Motos" />
    </div>
  );
}

function TariffGroup({ rows, title }) {
  if (rows.length === 0) {
    return (
      <section className="tariff-detail-group">
        <h3>{title}</h3>
        <p>Tarifa pendiente</p>
      </section>
    );
  }

  return (
    <section className="tariff-detail-group">
      <h3>{title}</h3>
      <dl>
        {rows.map((rate) => (
          <div key={rate.label}>
            <dt>{rate.label}</dt>
            <dd>{rate.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function VisualParkingRates({ parkingLot }) {
  const carRows = getVehicleRateRows(parkingLot, 'car').map((rate) => [rate.label, rate.value]);
  const motoRows = getVehicleRateRows(parkingLot, 'moto').map((rate) => [rate.label, rate.value]);

  return (
    <div className="visual-parking-rates">
      <VisualTariffSection
        title="Tarifa Carros"
        rows={carRows.length > 0 ? carRows : [['Tarifa', 'Pendiente']]}
      />
      <VisualTariffSection
        title="Tarifa Motos"
        rows={motoRows.length > 0 ? motoRows : [['Tarifa', 'Pendiente']]}
      />
    </div>
  );
}

function VisualTariffsSchedule({ parkingLot }) {
  return (
    <div className="visual-tariff-schedule">
      <VisualParkingRates parkingLot={parkingLot} />
      <VisualTariffSection
        title="Horario"
        rows={getScheduleRows(parkingLot)}
      />
    </div>
  );
}

function VisualTariffSection({ rows, title }) {
  return (
    <section className="visual-tariff-section">
      <h3>{title}</h3>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}:</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function ParkingManagementPage({
  form,
  mode,
  slots,
  stats,
  selectedSlot,
  onCancel,
  onEdit,
  onFormChange,
  onLocationChange,
  onGoHome,
  onSave,
  onSelectSlot,
  onUpdateSlotStatus,
  onCloseSlotModal,
}) {
  if (mode === 'edit' || mode === 'register') {
    return (
      <ParkingForm
        form={form}
        mode={mode}
        onCancel={mode === 'register' ? onGoHome : onCancel}
        onFormChange={onFormChange}
        onLocationChange={onLocationChange}
        onSave={onSave}
      />
    );
  }

  return (
    <main className="parking-page">
      <section className="parking-head">
        <div>
          <span>Estado de la solicitud:</span>
          <strong><Check size={14} aria-hidden="true" />{getApprovalLabel(form.approvalStatus)}</strong>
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
          <article className="parking-info-grid__wide">
            <h2>Tarifas Actuales</h2>
            <VisualTariffsSchedule parkingLot={form} />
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

function ParkingForm({ form, mode, onCancel, onFormChange, onLocationChange, onSave }) {
  const [touchedFields, setTouchedFields] = useState({});
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const formErrors = getParkingFormErrors(form);
  const showNameFeedback = hasSubmitted || touchedFields.name || isAtMaxLength(form.name, PARKING_NAME_MAX_LENGTH);
  const showAddressFeedback = hasSubmitted || touchedFields.address || isAtMaxLength(form.address, PARKING_ADDRESS_MAX_LENGTH);
  const showPhoneFeedback = hasSubmitted || touchedFields.phone;
  const nameLimitMessage = isAtMaxLength(form.name, PARKING_NAME_MAX_LENGTH) ? MAX_LENGTH_MESSAGE : '';
  const addressLimitMessage = isAtMaxLength(form.address, PARKING_ADDRESS_MAX_LENGTH) ? MAX_LENGTH_MESSAGE : '';
  const nameMessage = showNameFeedback ? formErrors.name || nameLimitMessage : '';
  const addressMessage = showAddressFeedback ? formErrors.address || addressLimitMessage : '';
  const phoneMessage = showPhoneFeedback ? formErrors.phone : '';
  const imageMessage = hasSubmitted ? formErrors.image : '';

  function markFieldAsTouched(field) {
    setTouchedFields((currentFields) => (
      currentFields[field] ? currentFields : { ...currentFields, [field]: true }
    ));
  }

  function handleSubmit(event) {
    event.preventDefault();
    setHasSubmitted(true);

    if (formErrors.name || formErrors.address || formErrors.phone || formErrors.image) return;

    onSave();
  }

  return (
    <main className="parking-form-page">
      <section className="form-title-row">
        <h1>{mode === 'edit' ? 'Editar mi parqueadero' : 'Registrar mi parqueadero'}</h1>
        <button className="icon-button" type="button" onClick={onCancel} aria-label="Cerrar">
          <X size={21} aria-hidden="true" />
        </button>
      </section>

      <form className="parking-edit-form" onSubmit={handleSubmit}>
        <fieldset className="form-block form-block--wide">
          <legend><Info size={17} aria-hidden="true" />Información general</legend>
          <div className="form-two">
            <TextField
              label="Nombre del parqueadero"
              value={form.name}
              maxLength={PARKING_NAME_MAX_LENGTH}
              message={nameMessage}
              messageTone={formErrors.name ? 'error' : 'warning'}
              onBlur={() => markFieldAsTouched('name')}
              onChange={(value) => {
                markFieldAsTouched('name');
                onFormChange('name', value);
              }}
            />
            <TextField label="Capacidad total (puestos)" type="number" value={form.capacity} onChange={(value) => onFormChange('capacity', value)} />
          </div>
          <TextField
            label="Dirección"
            value={form.address}
            maxLength={PARKING_ADDRESS_MAX_LENGTH}
            message={addressMessage}
            messageTone={formErrors.address ? 'error' : 'warning'}
            onBlur={() => markFieldAsTouched('address')}
            onChange={(value) => {
              markFieldAsTouched('address');
              onFormChange('address', value);
            }}
          />
          <TextField
            label="Teléfono"
            value={form.phone}
            maxLength={PARKING_PHONE_LENGTH}
            inputMode="numeric"
            message={phoneMessage}
            pattern="[0-9]*"
            onBlur={() => markFieldAsTouched('phone')}
            onChange={(value) => {
              markFieldAsTouched('phone');
              const onlyNumbers = value.replace(/\D/g, '').slice(0, PARKING_PHONE_LENGTH);
              onFormChange('phone', onlyNumbers);
            }}
          />
          <ParkingLocationPicker
            latitude={form.latitude}
            longitude={form.longitude}
            onChange={onLocationChange}
          />
        </fieldset>

        <fieldset className="form-block form-block--rates">
          <legend><Car size={17} aria-hidden="true" />Tarifas</legend>
          <label className="text-field">
            <span>Categoría del Parqueadero</span>
            <select
              value={form.parkingCategory}
              title={parkingCategoryRates[form.parkingCategory]?.tooltip ?? 'Selecciona la categoría del parqueadero'}
              onChange={(event) => onFormChange('parkingCategory', event.target.value)}
            >
              <option value="">Seleccionar categoría</option>
              {Object.entries(parkingCategoryRates).map(([value, category]) => (
                <option key={value} value={value} title={category.tooltip}>{category.label}</option>
              ))}
            </select>
          </label>
          {form.tariffNotice && (
            <p className="tariff-notice">{form.tariffNotice}</p>
          )}
          <RateGroup
            category={form.parkingCategory}
            fields={carRateFields}
            form={form}
            title="Tarifa Carros"
            onChange={onFormChange}
          />
          <RateGroup
            category={form.parkingCategory}
            fields={motoRateFields}
            form={form}
            title="Tarifa Motos"
            onChange={onFormChange}
          />
          <div className="legal-rate-card">
            <Info size={17} aria-hidden="true" />
            <p>Las tarifas registradas deben respetar los topes máximos establecidos por la regulación vigente del Municipio de Ipiales. El sistema permite establecer valores inferiores, pero no superiores a los autorizados.</p>
          </div>
        </fieldset>

        <fieldset className="form-block form-block--schedule">
          <legend><Clock3 size={17} aria-hidden="true" />Horario</legend>
          <TimeField
            label="Hora de Apertura"
            value={form.opening}
            onChange={(value) => onFormChange('opening', value)}
          />
          <TimeField
            label="Hora de Cierre"
            value={form.closing}
            onChange={(value) => onFormChange('closing', value)}
          />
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
                onFormChange('imageFile', file);
                onFormChange('imageUrl', '');
              }}
            />
            <div
              className="parking-photo"
              style={form.imageUrl ? {
                backgroundImage: `url(${form.imageUrl})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              } : form.imagePreview ? {
                backgroundImage: `url(${form.imagePreview})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              } : {}}
            />
            <div className="image-upload-actions">
              <button
                type="button"
                onClick={() => document.getElementById('parking-image-input').click()}
              >
                <Edit3 size={14} aria-hidden="true" />
                Subir desde PC
              </button>
              {(form.imagePreview || form.imageUrl) && (
                <button
                  type="button"
                  className="clear-image-button"
                  onClick={() => {
                    document.getElementById('parking-image-input').value = '';
                    onFormChange('imagePreview', null);
                    onFormChange('imageFile', null);
                    onFormChange('imageUrl', '');
                  }}
                >
                  <Trash2 size={14} aria-hidden="true" />
                  Eliminar
                </button>
              )}
            </div>
            {(form.imagePreview || form.imageUrl) && (
              <small className="image-source-label">
                {form.imageFile ? 'Imagen desde PC (se subirá al guardar)' : form.imagePreview ? 'Imagen desde PC (previsualización local)' : 'Imagen desde URL'}
              </small>
            )}
          </div>
          {imageMessage && (
            <p className="form-field-message form-field-message--error" role="alert">
              {imageMessage}
            </p>
          )}
          <div className="image-url-input">
            <TextField
              label="O pega una URL externa"
              placeholder="https://ejemplo.com/imagen.jpg"
              type="url"
              value={form.imageUrl}
              onChange={(value) => {
                const trimmedValue = value.trim();
                onFormChange('imageUrl', value);
                if (trimmedValue) {
                  onFormChange('imagePreview', trimmedValue);
                  onFormChange('imageFile', null);
                  document.getElementById('parking-image-input').value = '';
                } else {
                  onFormChange('imagePreview', null);
                  onFormChange('imageFile', null);
                }
              }}
            />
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

function TextField({
  inputMode,
  label,
  message,
  messageTone = 'error',
  onBlur,
  onChange,
  maxLength,
  pattern,
  placeholder = '',
  type = 'text',
  value,
}) {
  return (
    <label className="text-field">
      <span>{label}</span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        inputMode={inputMode}
        pattern={pattern}
        aria-invalid={messageTone === 'error' && Boolean(message)}
        onBlur={onBlur}
        onChange={(event) => onChange(event.target.value)}
      />
      {message && (
        <small className={`form-field-message form-field-message--${messageTone}`} role={messageTone === 'error' ? 'alert' : 'status'}>
          {message}
        </small>
      )}
    </label>
  );
}

function getParkingFormErrors(form) {
  return {
    name: getMinimumTextError(form.name, PARKING_MIN_TEXT_LENGTH, PARKING_NAME_MIN_LENGTH_MESSAGE),
    address: getMinimumTextError(form.address, PARKING_MIN_TEXT_LENGTH, PARKING_ADDRESS_MIN_LENGTH_MESSAGE),
    phone: isValidParkingPhone(form.phone) ? '' : PARKING_PHONE_MESSAGE,
    image: hasParkingImage(form) ? '' : PARKING_IMAGE_MESSAGE,
  };
}

function getMinimumTextError(value, minLength, message) {
  return String(value ?? '').trim().length < minLength ? message : '';
}

function isValidParkingPhone(value) {
  return new RegExp(`^3\\d{${PARKING_PHONE_LENGTH - 1}}$`).test(String(value ?? ''));
}

function hasParkingImage(form) {
  const imagePreview = typeof form.imagePreview === 'string' ? form.imagePreview.trim() : form.imagePreview;
  return Boolean(form.imageFile || String(form.imageUrl ?? '').trim() || imagePreview);
}

function isAtMaxLength(value, maxLength) {
  return String(value ?? '').length >= maxLength;
}

function TimeField({ label, onChange, value }) {
  return (
    <label className="text-field time-field">
      <span>{label}</span>
      <input
        type="time"
        value={toTimeInputValue(value)}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => event.preventDefault()}
      />
    </label>
  );
}

function RateGroup({ category, fields, form, onChange, title }) {
  const visibleFields = fields.filter((field) => getTariffConstraints(category, field.key));

  if (visibleFields.length === 0) return null;

  return (
    <div className="rate-group">
      <h3>{title}</h3>
      {visibleFields.map((field) => {
        const constraints = getTariffConstraints(category, field.key);

        return (
          <CurrencyNumberField
            key={field.key}
            constraints={constraints}
            label={field.label}
            value={form[field.key]}
            onChange={(value) => onChange(field.key, value)}
          />
        );
      })}
    </div>
  );
}

function CurrencyNumberField({ constraints, label, onChange, value }) {
  return (
    <label className="text-field currency-field">
      <span>{label}</span>
      <div className="currency-input">
        <span aria-hidden="true">$</span>
        <input
          inputMode="numeric"
          min={constraints.min}
          max={constraints.max}
          step="100"
          type="number"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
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
            <img
              className="detail-photo"
              src={getParkingImageSrc(detailRequest, parkingDetailPhoto)}
              alt={`Imagen de ${detailRequest.name}`}
              onError={(event) => {
                event.currentTarget.onerror = null;
                event.currentTarget.src = parkingDetailPhoto;
              }}
            />
            <DetailGroup icon={<UserRound size={17} />} title="Información del dueño">
              <KeyValue label="Nombre" value={detailRequest.owner} />
              <KeyValue label="Teléfono" value={detailRequest.phone} />
              <KeyValue label="Correo" value={detailRequest.email} />
            </DetailGroup>
            <DetailGroup icon={<MapPin size={17} />} title="Datos del sitio">
              <KeyValue label="Capacidad" value={detailRequest.capacity} />
              <KeyValue label="Ubicación exacta" value={detailRequest.address} />
            </DetailGroup>
            <DetailGroup icon={<Car size={17} />} title="Tarifas actuales">
              <VisualTariffsSchedule parkingLot={detailRequest} />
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
        <ParkingMap parkingLots={parkingLots} selectedLotId={selectedLot?.id} height="100%" />
      </section>
    </div>
  );
}

function SiteFooter() {
  return (
    <footer className="site-footer">
      <BrandLogo compact />
      <p>2026 ParkNow. Todos los derechos reservados</p>
      <p>Diseño y desarrollo: RosaMaria Muñoz, Damarys Revelo, Erika Pinchao, Jonathan Ordoñez, Nikolas Mutis</p>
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

function toParkingForm(parkingLot) {
  return {
    id: parkingLot.id,
    name: parkingLot.name ?? '',
    capacity: parkingLot.totalSpaces ?? 1,
    totalSpaces: parkingLot.totalSpaces ?? 1,
    availableSpaces: parkingLot.availableSpaces ?? parkingLot.totalSpaces ?? 1,
    address: parkingLot.address ?? '',
    zone: parkingLot.zone ?? '',
    phone: parkingLot.phone ?? '',
    latitude: parkingLot.latitude ?? '',
    longitude: parkingLot.longitude ?? '',
    parkingCategory: parkingLot.parkingCategory ?? '',
    motoRate: parkingLot.motoRate ?? '',
    carRate: parkingLot.carRate ?? '',
    carInitialRate: parseCurrencyNumber(parkingLot.carInitialRate ?? parkingLot.carRate) || '',
    carAdditionalRate: parseCurrencyNumber(parkingLot.carAdditionalRate) || '',
    carDailyRate: parseCurrencyNumber(parkingLot.carDailyRate) || '',
    motoInitialRate: parseCurrencyNumber(parkingLot.motoInitialRate ?? parkingLot.motoRate) || '',
    motoAdditionalRate: parseCurrencyNumber(parkingLot.motoAdditionalRate) || '',
    motoDailyRate: parseCurrencyNumber(parkingLot.motoDailyRate) || '',
    opening: parkingLot.opening ?? '',
    closing: parkingLot.closing ?? '',
    schedule: parkingLot.schedule ?? '',
    rates: parkingLot.rates ?? '',
    tariffNotice: '',
    approvalStatus: parkingLot.approvalStatus ?? 'pendiente',
    isActive: parkingLot.isActive ?? true,
    imageUrl: parkingLot.imageUrl ?? '',
    imageFile: null,
    imagePreview: parkingLot.imageUrl || null,
  };
}

function getParkingSchedule(parkingLot) {
  if (parkingLot.opening && parkingLot.closing) {
    return `${parkingLot.opening} - ${parkingLot.closing}`;
  }

  return parkingLot.schedule ?? 'Horario pendiente';
}

function getVehicleRateRows(parkingLot, vehicleType) {
  if (!parkingLot) return [];

  const isCar = vehicleType === 'car';
  const rows = [
    {
      label: 'Hora Inicial',
      value: isCar ? parkingLot.carInitialRate ?? parkingLot.carRate : parkingLot.motoInitialRate ?? parkingLot.motoRate,
    },
    {
      label: 'Hora Adicional',
      value: isCar ? parkingLot.carAdditionalRate : parkingLot.motoAdditionalRate,
      hidden: parkingLot.parkingCategory === 'C',
    },
    {
      label: '24 Horas',
      value: isCar ? parkingLot.carDailyRate : parkingLot.motoDailyRate,
    },
  ];

  return rows
    .filter((row) => !row.hidden)
    .map((row) => ({ label: row.label, value: formatDisplayMoney(row.value) }))
    .filter((row) => row.value);
}

function getScheduleRows(parkingLot) {
  if (!parkingLot) return [['Horario', 'Pendiente']];

  if (parkingLot.opening || parkingLot.closing) {
    return [
      ['Apertura', parkingLot.opening || 'Pendiente'],
      ['Cierre', parkingLot.closing || 'Pendiente'],
    ];
  }

  if (parkingLot.schedule && parkingLot.schedule !== 'Horario pendiente') {
    return [['Horario', parkingLot.schedule]];
  }

  return [['Horario', 'Pendiente']];
}

function isTariffField(field) {
  return [...carRateFields, ...motoRateFields].some((rateField) => rateField.key === field);
}

function getTariffConstraints(category, field) {
  return parkingCategoryRates[category]?.rates[field] ?? null;
}

function normalizeNumericInput(value) {
  if (value === '') return '';

  const parsedValue = parseCurrencyNumber(value);
  if (!Number.isFinite(parsedValue)) return '';

  return Math.max(Math.round(parsedValue), 0);
}

function parseCurrencyNumber(value) {
  if (value === null || value === undefined || value === '') return NaN;

  const normalizedValue = String(value).replace(/[^\d]/g, '');
  if (!normalizedValue) return NaN;

  return Number(normalizedValue);
}

function formatDisplayMoney(value) {
  const numericValue = parseCurrencyNumber(value);
  if (!Number.isFinite(numericValue)) return '';

  return `$ ${new Intl.NumberFormat('es-CO', {
    maximumFractionDigits: 0,
  }).format(numericValue)}`;
}

function validateTariffs(form) {
  const category = parkingCategoryRates[form.parkingCategory];
  if (!category) return 'Por favor selecciona la categoría del parqueadero.';

  for (const [field, constraints] of Object.entries(category.rates)) {
    const value = parseCurrencyNumber(form[field]);

    if (!Number.isFinite(value)) return 'Por favor completa todas las tarifas obligatorias antes de guardar.';
    if (value > constraints.max) return 'El valor excede el límite máximo permitido para esta categoría.';
    if (value < constraints.min) return 'El valor ingresado es inferior al mínimo permitido.';
  }

  return '';
}

function toTimeInputValue(value) {
  if (!value) return '';

  const normalizedValue = String(value).trim();
  const twentyFourHourMatch = normalizedValue.match(/^([01]\d|2[0-3]):([0-5]\d)/);
  if (twentyFourHourMatch) return `${twentyFourHourMatch[1]}:${twentyFourHourMatch[2]}`;

  const twelveHourMatch = normalizedValue.match(/^(\d{1,2}):([0-5]\d)\s*(AM|PM)$/i);
  if (!twelveHourMatch) return '';

  let hours = Number(twelveHourMatch[1]);
  const minutes = twelveHourMatch[2];
  const period = twelveHourMatch[3].toUpperCase();

  if (period === 'PM' && hours < 12) hours += 12;
  if (period === 'AM' && hours === 12) hours = 0;

  return `${String(hours).padStart(2, '0')}:${minutes}`;
}

function getParkingImageSrc(parkingLot, fallbackImage) {
  const imageUrl = parkingLot?.imageUrl?.trim();
  return imageUrl || fallbackImage;
}

function getApprovalLabel(status) {
  const labels = {
    aprobado: 'Aceptada',
    pendiente: 'Pendiente',
    rechazado: 'Rechazada',
  };

  return labels[status] ?? 'Pendiente';
}

function createSlotsFromParkingLot(parkingLot) {
  const totalSpaces = clampCapacity(parkingLot.totalSpaces ?? parkingLot.capacity ?? 1);
  const availableSpaces = Math.min(Math.max(Number(parkingLot.availableSpaces ?? totalSpaces), 0), totalSpaces);
  const occupiedIndexes = new Set(
    Array.from({ length: totalSpaces - availableSpaces }, (_, index) => availableSpaces + index),
  );

  return createSlots(totalSpaces, occupiedIndexes);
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
  return Math.min(Math.max(Math.round(parsedValue),1), 500);
}

function isLocalRecordId(value) {
  return typeof value === 'number' || String(value).startsWith('demo');
}

export default App;
