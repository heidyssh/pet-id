// Íconos de trazo redondeado, a juego con la tipografía amable de PetID.
function Icono({ children, className = 'size-5', ...props }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {children}
    </svg>
  );
}

export const IconoCorreo = (p) => (
  <Icono {...p}>
    <rect x="3" y="5" width="18" height="14" rx="3" />
    <path d="m4 7 8 6 8-6" />
  </Icono>
);

export const IconoCandado = (p) => (
  <Icono {...p}>
    <rect x="4.5" y="10.5" width="15" height="10" rx="3" />
    <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
  </Icono>
);

export const IconoOjo = (p) => (
  <Icono {...p}>
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
    <circle cx="12" cy="12" r="3" />
  </Icono>
);

export const IconoOjoTachado = (p) => (
  <Icono {...p}>
    <path d="M3 3l18 18" />
    <path d="M10.6 5.6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-3 3.7M6.3 6.9A15.7 15.7 0 0 0 2.5 12s3.5 6.5 9.5 6.5a9.3 9.3 0 0 0 4.4-1.1" />
    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
  </Icono>
);

export const IconoAlerta = (p) => (
  <Icono {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7.5v5.5M12 16.5h.01" />
  </Icono>
);

export const IconoCheck = (p) => (
  <Icono {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="m8 12.5 2.7 2.7L16 9.8" />
  </Icono>
);

export const IconoFlecha = (p) => (
  <Icono {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Icono>
);

export const IconoAtras = (p) => (
  <Icono {...p}>
    <path d="M15 6l-6 6 6 6" />
  </Icono>
);

export const IconoCarpeta = (p) => (
  <Icono {...p}>
    <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.6l2 2.2h7.4A2.5 2.5 0 0 1 21 9.7v7.8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5Z" />
  </Icono>
);

export const IconoCalendario = (p) => (
  <Icono {...p}>
    <rect x="3" y="5" width="18" height="16" rx="3" />
    <path d="M7 3v4M17 3v4M3 10h18" />
    <path d="m8.5 15 2.2 2.2 4.8-5" />
  </Icono>
);

export const IconoCorazon = (p) => (
  <Icono {...p}>
    <path d="M12 20s-7.5-4.4-7.5-10.1A4.4 4.4 0 0 1 12 7.3a4.4 4.4 0 0 1 7.5 2.6C19.5 15.6 12 20 12 20Z" />
  </Icono>
);

export const IconoPin = (p) => (
  <Icono {...p}>
    <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" />
    <circle cx="12" cy="10" r="2.4" />
  </Icono>
);

export const IconoGrafica = (p) => (
  <Icono {...p}>
    <path d="M4 4v16h16" />
    <path d="M8.5 16v-4M12.5 16V9M16.5 16v-6" />
  </Icono>
);

export const IconoSalir = (p) => (
  <Icono {...p}>
    <path d="M14 4h3.5A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5H14" />
    <path d="M10 16l-4-4 4-4M6 12h10" />
  </Icono>
);

export const IconoEscudo = (p) => (
  <Icono {...p}>
    <path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6Z" />
    <path d="m9 12 2.2 2.2L15.5 10" />
  </Icono>
);

// Huella de PetID, rellena.
export function Huella({ className = 'size-6', ...props }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className} fill="currentColor" {...props}>
      <path d="M32 33c-8.6 0-15 7.4-15 13.3 0 4.2 3.3 6.7 7.4 6.7 3 0 4.8-1.5 7.6-1.5s4.6 1.5 7.6 1.5c4.1 0 7.4-2.5 7.4-6.7C47 40.4 40.6 33 32 33Z" />
      <ellipse cx="15.5" cy="27" rx="5.2" ry="6.4" transform="rotate(-18 15.5 27)" />
      <ellipse cx="25" cy="16.5" rx="5.2" ry="6.8" transform="rotate(-6 25 16.5)" />
      <ellipse cx="39" cy="16.5" rx="5.2" ry="6.8" transform="rotate(6 39 16.5)" />
      <ellipse cx="48.5" cy="27" rx="5.2" ry="6.4" transform="rotate(18 48.5 27)" />
    </svg>
  );
}
