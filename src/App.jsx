import { useEffect, useMemo, useState } from 'react';
import AppHeader from './components/AppHeader.jsx';
import PublicMapSection from './components/PublicMapSection.jsx';
import AuthPanel from './components/AuthPanel.jsx';
import AdminWorkspace from './components/AdminWorkspace.jsx';
import { mockParkingLots } from './data/mockParkingLots.js';
import { isSupabaseConfigured } from './lib/supabaseClient.js';
import { getPublicParkingLots } from './services/parkingService.js';
import { normalizeParkingLot } from './utils/availability.js';

function App() {
  const [parkingLots, setParkingLots] = useState(mockParkingLots.map(normalizeParkingLot));
  const [selectedParkingId, setSelectedParkingId] = useState(mockParkingLots[0].id);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');
  const [dataState, setDataState] = useState('demo');

  useEffect(() => {
    let isMounted = true;

    async function loadParkingLots() {
      try {
        const data = await getPublicParkingLots();
        if (!isMounted) return;

        setParkingLots(data.map(normalizeParkingLot));
        setSelectedParkingId(data[0]?.id ?? null);
        setDataState(isSupabaseConfigured && !data[0]?.id?.startsWith('demo') ? 'supabase' : 'demo');
      } catch (error) {
        console.warn('No fue posible cargar Supabase. Se usaran datos demo.', error);
        if (isMounted) {
          setParkingLots(mockParkingLots.map(normalizeParkingLot));
          setSelectedParkingId(mockParkingLots[0].id);
          setDataState('demo');
        }
      }
    }

    loadParkingLots();

    return () => {
      isMounted = false;
    };
  }, []);

  const filteredParkingLots = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return parkingLots.filter((parkingLot) => {
      const matchesStatus = statusFilter === 'todos' || parkingLot.status === statusFilter;
      const matchesQuery =
        normalizedQuery.length === 0 ||
        [parkingLot.name, parkingLot.address, parkingLot.zone]
          .join(' ')
          .toLowerCase()
          .includes(normalizedQuery);

      return matchesStatus && matchesQuery;
    });
  }, [parkingLots, query, statusFilter]);

  const selectedParkingLot =
    parkingLots.find((parkingLot) => parkingLot.id === selectedParkingId) ?? filteredParkingLots[0];

  return (
    <div className="app-shell">
      <AppHeader />
      <main>
        <PublicMapSection
          dataState={dataState}
          parkingLots={filteredParkingLots}
          allParkingLots={parkingLots}
          selectedParkingLot={selectedParkingLot}
          query={query}
          statusFilter={statusFilter}
          onQueryChange={setQuery}
          onStatusFilterChange={setStatusFilter}
          onSelectParkingLot={setSelectedParkingId}
        />

        <section className="workspace-grid" id="administracion">
          <AuthPanel />
          <AdminWorkspace selectedParkingLot={selectedParkingLot} />
        </section>
      </main>
    </div>
  );
}

export default App;
