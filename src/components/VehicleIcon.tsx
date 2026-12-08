import { VehicleConfig } from '../game/types';

interface VehicleIconProps {
  vehicle: VehicleConfig;
  className?: string;
}

export function VehicleIcon({ vehicle, className = 'w-20 h-10' }: VehicleIconProps) {
  return (
    <svg viewBox="0 0 120 60" className={className} aria-hidden="true">
      {vehicle.id === 'jeep' && (
        <g>
          <path
            d="M34 26 L44 10 L74 10 L84 26"
            fill="none"
            stroke="#334155"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect
            x="16"
            y="22"
            width="86"
            height="20"
            rx="6"
            fill={vehicle.primaryColor}
            stroke="#0F172A"
            strokeWidth="2.5"
          />
          <rect x="20" y="30" width="78" height="4" fill={vehicle.accentColor} />
          <rect x="10" y="21" width="7" height="16" rx="2" fill="#1E293B" />
          <circle cx="98" cy="29" r="3" fill="#FEF08A" />
          <circle cx="34" cy="45" r="11" fill="#0F172A" stroke="#CBD5E1" strokeWidth="3" />
          <circle cx="84" cy="45" r="11" fill="#0F172A" stroke="#CBD5E1" strokeWidth="3" />
        </g>
      )}
      {vehicle.id === 'dirtbike' && (
        <g>
          <path
            d="M28 40 L46 22 L72 20 L88 32 L66 36 L44 38 Z"
            fill={vehicle.primaryColor}
            stroke="#0F172A"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <rect x="44" y="18" width="22" height="5" rx="2.5" fill={vehicle.secondaryColor} />
          <rect x="70" y="17" width="10" height="8" rx="2" fill={vehicle.accentColor} />
          <circle cx="32" cy="44" r="11" fill="#0F172A" stroke="#CBD5E1" strokeWidth="3" />
          <circle cx="88" cy="44" r="11" fill="#0F172A" stroke="#CBD5E1" strokeWidth="3" />
        </g>
      )}
      {vehicle.id === 'monster' && (
        <g>
          <path
            d="M16 32 L16 18 L44 18 L52 8 L76 8 L84 18 L104 20 L104 34 L16 34 Z"
            fill={vehicle.primaryColor}
            stroke="#0F172A"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <polygon points="53,11 74,11 80,18 48,18" fill="#BAE6FD" />
          <rect x="20" y="24" width="80" height="4" fill={vehicle.accentColor} />
          <circle cx="33" cy="43" r="14" fill="#0F172A" stroke="#CBD5E1" strokeWidth="3.5" />
          <circle cx="87" cy="43" r="14" fill="#0F172A" stroke="#CBD5E1" strokeWidth="3.5" />
        </g>
      )}
      {vehicle.id === 'buggy' && (
        <g>
          <polygon points="16,20 30,15 32,26" fill={vehicle.secondaryColor} />
          <path
            d="M18 38 L24 25 L62 19 L104 30 L100 39 Z"
            fill={vehicle.primaryColor}
            stroke="#0F172A"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <rect x="34" y="29" width="52" height="4" fill={vehicle.accentColor} />
          <circle cx="33" cy="44" r="11" fill="#0F172A" stroke="#CBD5E1" strokeWidth="3" />
          <circle cx="87" cy="44" r="11" fill="#0F172A" stroke="#CBD5E1" strokeWidth="3" />
        </g>
      )}
      {vehicle.id === 'lamborghini' && (
        <g>
          <polygon points="10,24 22,19 24,29" fill={vehicle.secondaryColor} />
          <path
            d="M14 40 L16 27 L44 22 L68 18 L108 32 L104 40 Z"
            fill={vehicle.primaryColor}
            stroke="#0F172A"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <polygon points="46,23 66,20 82,28 48,28" fill="#0F172A" />
          <circle cx="32" cy="44" r="11" fill="#0F172A" stroke="#CBD5E1" strokeWidth="3" />
          <circle cx="88" cy="44" r="11" fill="#0F172A" stroke="#CBD5E1" strokeWidth="3" />
        </g>
      )}
      {vehicle.id === 'bmw' && (
        <g>
          <path
            d="M14 40 L16 26 L38 24 L52 15 L76 15 L90 25 L106 29 L104 40 Z"
            fill={vehicle.primaryColor}
            stroke="#0F172A"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <polygon points="42,24 54,17 74,17 85,24" fill="#1E293B" />
          <rect x="28" y="30" width="60" height="2.5" fill="#38BDF8" />
          <rect x="28" y="32.5" width="60" height="2.5" fill="#1E3A8A" />
          <rect x="28" y="35" width="60" height="2.5" fill="#EF4444" />
          <circle cx="33" cy="44" r="11" fill="#0F172A" stroke="#CBD5E1" strokeWidth="3" />
          <circle cx="87" cy="44" r="11" fill="#0F172A" stroke="#CBD5E1" strokeWidth="3" />
        </g>
      )}
      {vehicle.id === 'bugatti' && (
        <g>
          <rect x="12" y="21" width="12" height="4" rx="1.5" fill={vehicle.secondaryColor} />
          <path
            d="M14 40 L16 26 L48 18 L72 18 L90 25 L108 32 L104 40 Z"
            fill={vehicle.secondaryColor}
            stroke="#0F172A"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M58 19 L72 19 L90 25 L107 32 L104 39 L56 39 Q48 29 58 19 Z"
            fill={vehicle.primaryColor}
          />
          <path
            d="M62 21 Q46 30 56 38"
            fill="none"
            stroke={vehicle.accentColor}
            strokeWidth="2.5"
          />
          <circle cx="32" cy="44" r="11" fill="#0F172A" stroke="#CBD5E1" strokeWidth="3" />
          <circle cx="88" cy="44" r="11" fill="#0F172A" stroke="#CBD5E1" strokeWidth="3" />
        </g>
      )}
      {vehicle.id === 'ninjah2r' && (
        <g>
          <rect x="18" y="34" width="16" height="4" rx="1.5" fill="#475569" />
          <path
            d="M24 38 L40 26 L68 20 L92 28 L82 38 Z"
            fill={vehicle.secondaryColor}
            stroke="#020617"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M46 25 L68 21 L88 28 L72 36 L44 35 Z" fill={vehicle.primaryColor} />
          <polygon points="68,20 78,12 85,24" fill="#38BDF8" />
          <rect x="44" y="27" width="18" height="3" fill={vehicle.accentColor} />
          <circle cx="31" cy="44" r="11" fill="#0F172A" stroke="#CBD5E1" strokeWidth="3" />
          <circle cx="89" cy="44" r="11" fill="#0F172A" stroke="#CBD5E1" strokeWidth="3" />
        </g>
      )}
      {vehicle.id === 'turbo' && (
        <g>
          <polygon points="10,22 24,15 26,28" fill={vehicle.secondaryColor} />
          <path
            d="M14 40 L16 26 L44 21 L72 19 L110 32 L106 40 Z"
            fill={vehicle.primaryColor}
            stroke="#020617"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <polygon points="48,22 68,20 84,28 50,28" fill="#0F172A" />
          <rect x="26" y="32" width="58" height="3" fill={vehicle.accentColor} />
          <circle cx="15" cy="33" r="3.5" fill="#38BDF8" />
          <circle cx="32" cy="44" r="11" fill="#0F172A" stroke="#CBD5E1" strokeWidth="3" />
          <circle cx="88" cy="44" r="11" fill="#0F172A" stroke="#CBD5E1" strokeWidth="3" />
        </g>
      )}
      {vehicle.id === 'hyper' && (
        <g>
          <polygon points="8,19 25,13 27,27" fill={vehicle.secondaryColor} />
          <path
            d="M12 40 L15 26 L46 21 L74 19 L112 33 L105 40 Z"
            fill={vehicle.primaryColor}
            stroke="#020617"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <polygon points="48,22 70,20 86,29 52,29" fill="#090D16" />
          <rect x="24" y="32" width="64" height="3" fill={vehicle.accentColor} />
          <circle cx="14" cy="33" r="4" fill="#22D3EE" />
          <circle cx="32" cy="44" r="11" fill="#0F172A" stroke="#CBD5E1" strokeWidth="3" />
          <circle cx="88" cy="44" r="11" fill="#0F172A" stroke="#CBD5E1" strokeWidth="3" />
        </g>
      )}
      {vehicle.id === 'ultrahyper' && (
        <g>
          <polygon points="6,17 26,11 28,27" fill={vehicle.secondaryColor} />
          <path
            d="M12 40 L14 25 L48 20 L76 19 L114 34 L106 40 Z"
            fill={vehicle.primaryColor}
            stroke="#020617"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <polygon points="48,21 72,20 88,29 52,29" fill="#090D16" />
          <rect x="22" y="32" width="70" height="3.5" fill={vehicle.accentColor} />
          <circle cx="13" cy="33" r="4.5" fill="#38BDF8" />
          <circle cx="32" cy="44" r="11" fill="#0F172A" stroke="#CBD5E1" strokeWidth="3" />
          <circle cx="88" cy="44" r="11" fill="#0F172A" stroke="#CBD5E1" strokeWidth="3" />
        </g>
      )}
    </svg>
  );
}
