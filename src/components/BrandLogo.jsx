import logoUrl from '../assets/logo.png';

function BrandLogo({ className = '', compact = false, full = false }) {
  if (full) {
    return <img className={`brand-logo-full ${className}`.trim()} src={logoUrl} alt="ParkNow" />;
  }

  return (
    <span className={`brand-logo ${compact ? 'brand-logo--compact' : ''} ${className}`.trim()}>
      <span className="brand-logo__mark">
        <img src={logoUrl} alt="ParkNow" />
      </span>
    </span>
  );
}

export default BrandLogo;
