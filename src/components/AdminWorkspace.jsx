import { Building2, CheckCircle2, CircleOff, Save, Upload, UsersRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { updateParkingAvailability, upsertParkingLot } from '../services/parkingService.js';

const emptyParkingForm = {
  id: null,
  name: '',
  address: '',
  zone: '',
  phone: '',
  schedule: '',
  rates: '',
  latitude: '',
  longitude: '',
  totalSpaces: 0,
  availableSpaces: 0,
  isActive: true,
};

function AdminWorkspace({ selectedParkingLot }) {
  const [form, setForm] = useState(emptyParkingForm);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!selectedParkingLot) return;
    setForm({
      id: selectedParkingLot.id,
      name: selectedParkingLot.name,
      address: selectedParkingLot.address,
      zone: selectedParkingLot.zone,
      phone: selectedParkingLot.phone,
      schedule: selectedParkingLot.schedule,
      rates: selectedParkingLot.rates,
      latitude: selectedParkingLot.latitude,
      longitude: selectedParkingLot.longitude,
      totalSpaces: selectedParkingLot.totalSpaces,
      availableSpaces: selectedParkingLot.availableSpaces,
      isActive: selectedParkingLot.isActive,
    });
  }, [selectedParkingLot]);

  function updateField(field, value) {
    setForm((currentForm) => ({ ...currentForm, [field]: value }));
  }

  async function handleSave(event) {
    event.preventDefault();
    setNotice('');

    try {
      await upsertParkingLot(form);
      setNotice('Informacion lista para guardar en Supabase.');
    } catch (error) {
      setNotice(error.message);
    }
  }

  async function handleAvailabilityUpdate() {
    setNotice('');
    try {
      await updateParkingAvailability(selectedParkingLot?.id, Number(form.availableSpaces));
      setNotice('Disponibilidad actualizada.');
    } catch (error) {
      setNotice(error.message);
    }
  }

  return (
    <section className="tool-panel admin-panel" aria-labelledby="admin-title">
      <div className="panel-heading">
        <span className="panel-icon">
          <Building2 size={22} aria-hidden="true" />
        </span>
        <div>
          <h2 id="admin-title">Panel del administrador</h2>
        </div>
      </div>

      <form className="admin-form" onSubmit={handleSave}>
        <label>
          Nombre del parqueadero
          <input value={form.name} onChange={(event) => updateField('name', event.target.value)} required />
        </label>
        <label>
          Zona
          <input value={form.zone} onChange={(event) => updateField('zone', event.target.value)} required />
        </label>
        <label className="wide">
          Direccion
          <input value={form.address} onChange={(event) => updateField('address', event.target.value)} required />
        </label>
        <label>
          Telefono
          <input value={form.phone} onChange={(event) => updateField('phone', event.target.value)} required />
        </label>
        <label>
          Horario
          <input value={form.schedule} onChange={(event) => updateField('schedule', event.target.value)} required />
        </label>
        <label className="wide">
          Tarifas
          <input value={form.rates} onChange={(event) => updateField('rates', event.target.value)} required />
        </label>
        <label>
          Latitud
          <input
            type="number"
            step="0.000001"
            value={form.latitude}
            onChange={(event) => updateField('latitude', event.target.value)}
            required
          />
        </label>
        <label>
          Longitud
          <input
            type="number"
            step="0.000001"
            value={form.longitude}
            onChange={(event) => updateField('longitude', event.target.value)}
            required
          />
        </label>
        <label>
          Puestos totales
          <input
            min="1"
            type="number"
            value={form.totalSpaces}
            onChange={(event) => updateField('totalSpaces', Number(event.target.value))}
            required
          />
        </label>
        <label>
          Puestos disponibles
          <input
            min="0"
            max={form.totalSpaces}
            type="number"
            value={form.availableSpaces}
            onChange={(event) => updateField('availableSpaces', Number(event.target.value))}
            required
          />
        </label>

        <label className="switch-row wide">
          <input
            type="checkbox"
            checked={form.isActive}
            onChange={(event) => updateField('isActive', event.target.checked)}
          />
          <span>{form.isActive ? 'Parqueadero activo' : 'Parqueadero temporalmente inactivo'}</span>
        </label>

        <div className="admin-actions wide">
          <button className="primary-action" type="submit">
            <Save size={18} aria-hidden="true" />
            Guardar informacion
          </button>
          <button className="secondary-action" type="button" onClick={handleAvailabilityUpdate}>
            <CheckCircle2 size={18} aria-hidden="true" />
            Actualizar cupos
          </button>
          <button className="secondary-action" type="button">
            <Upload size={18} aria-hidden="true" />
            Foto
          </button>
        </div>
      </form>

      <div className="approval-row">
        <span>
          <UsersRound size={18} aria-hidden="true" />
          Superadministrador
        </span>
        <span>
          <CircleOff size={18} aria-hidden="true" />
          Estado pendiente de aprobacion
        </span>
      </div>

      {notice && <p className="form-message">{notice}</p>}
    </section>
  );
}

export default AdminWorkspace;
