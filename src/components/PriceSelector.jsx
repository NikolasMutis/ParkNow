import { useState } from 'react';

const PRICE_LISTS = {
  moto: ['1000', '1500', '2000', '2500', '3000'],
  carro: ['2000', '2500', '3000', '4000', '5000'],
};

const PRICE_LABELS = {
  moto: ['$1.000', '$1.500', '$2.000', '$2.500', '$3.000'],
  carro: ['$2.000', '$2.500', '$3.000', '$4.000', '$5.000'],
};

function PriceSelector({ label, value, onChange, type = 'carro' }) {
  const [showCustom, setShowCustom] = useState(false);
  const prices = PRICE_LISTS[type];
  const labels = PRICE_LABELS[type];
  const rawNumeric = String(value || '').replace(/[^\d]/g, '');
  const isPreset = prices.includes(rawNumeric);

  function handleSelect(price) {
    setShowCustom(false);
    onChange(price);
  }

  return (
    <div className="price-selector-group">
      <span className="price-selector-label">{label}</span>
      <div className="price-pills">
        {prices.map((price, i) => (
          <button
            key={price}
            type="button"
            className={`price-pill ${!showCustom && rawNumeric === price ? 'active' : ''}`}
            onClick={() => handleSelect(price)}
          >
            {labels[i]}
          </button>
        ))}
        <button
          type="button"
          className={`price-pill price-pill--custom ${showCustom ? 'active' : ''}`}
          onClick={() => { setShowCustom(true); onChange(''); }}
        >
          Otro
        </button>
      </div>
      <input
        className="price-custom-input"
        type="text"
        inputMode="numeric"
        placeholder={showCustom ? 'Escribe el valor (ej: 3500)' : 'Selecciona un valor de la lista'}
        value={value || ''}
        readOnly={!showCustom}
        onFocus={() => !showCustom && setShowCustom(true)}
        onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, ''))}
      />
    </div>
  );
}

export default PriceSelector;
