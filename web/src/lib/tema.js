import { useCallback, useEffect, useState } from 'react';

const CLAVE = 'petid-tema';

function aplicar(oscuro, animar) {
  const raiz = document.documentElement;
  if (animar) {
    raiz.classList.add('cambiando-tema');
    setTimeout(() => raiz.classList.remove('cambiando-tema'), 400);
  }
  raiz.classList.toggle('oscuro', oscuro);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', oscuro ? '#1b1613' : '#FF8C42');
}

// Tema claro (predeterminado) u oscuro; la elección se guarda en el navegador.
export function useTema() {
  const [oscuro, setOscuro] = useState(() => document.documentElement.classList.contains('oscuro'));

  // Mantiene sincronizadas otras pestañas abiertas.
  useEffect(() => {
    const alGuardar = (e) => {
      if (e.key !== CLAVE || !e.newValue) return;
      const valor = e.newValue === 'oscuro';
      aplicar(valor, true);
      setOscuro(valor);
    };
    window.addEventListener('storage', alGuardar);
    return () => window.removeEventListener('storage', alGuardar);
  }, []);

  const alternar = useCallback(() => {
    setOscuro((actual) => {
      const nuevo = !actual;
      aplicar(nuevo, true);
      try {
        localStorage.setItem(CLAVE, nuevo ? 'oscuro' : 'claro');
      } catch {
        /* sin almacenamiento: el cambio dura hasta recargar */
      }
      return nuevo;
    });
  }, []);

  return { oscuro, alternar };
}
