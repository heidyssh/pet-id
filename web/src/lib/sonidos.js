// Confirmaciones breves generadas en el navegador, sin descargar archivos de audio.
// Los navegadores solo permiten reproducirlas después de una interacción del usuario.
export function reproducirSonido(tipo = 'exito') {
  const AudioContexto = window.AudioContext || window.webkitAudioContext;
  if (!AudioContexto) return;

  try {
    const contexto = new AudioContexto();
    const volumen = contexto.createGain();
    const inicio = contexto.currentTime;
    const notas = tipo === 'pendiente'
      ? [{ frecuencia: 440, inicio: 0, duracion: 0.09 }]
      : [
          { frecuencia: 523.25, inicio: 0, duracion: 0.09 },
          { frecuencia: 659.25, inicio: 0.1, duracion: 0.13 },
        ];

    volumen.gain.setValueAtTime(0.0001, inicio);
    volumen.gain.exponentialRampToValueAtTime(0.055, inicio + 0.015);
    volumen.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.3);
    volumen.connect(contexto.destination);

    for (const nota of notas) {
      const oscilador = contexto.createOscillator();
      oscilador.type = 'sine';
      oscilador.frequency.setValueAtTime(nota.frecuencia, inicio + nota.inicio);
      oscilador.connect(volumen);
      oscilador.start(inicio + nota.inicio);
      oscilador.stop(inicio + nota.inicio + nota.duracion);
    }

    window.setTimeout(() => contexto.close().catch(() => {}), 450);
  } catch {
    // El sonido es una mejora opcional; nunca debe bloquear una acción.
  }
}
