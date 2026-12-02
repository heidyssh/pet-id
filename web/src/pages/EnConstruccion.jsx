import { useEffect } from 'react';
import { Huella } from '../components/Iconos.jsx';

// Marcador honesto para las secciones que aún no se construyen: no muestra datos inventados.
export default function EnConstruccion({ titulo, descripcion }) {
  useEffect(() => {
    document.title = `${titulo} · PetID`;
  }, [titulo]);

  return (
    <section>
      <h1 className="animate-aparecer font-titulo text-4xl font-black tracking-tight">{titulo}</h1>
      <p className="mt-2 animate-aparecer text-secundario [animation-delay:80ms]">La Ceiba, Atlántida</p>

      <div className="clay mt-8 flex animate-aparecer flex-col items-center px-8 py-16 text-center [animation-delay:160ms]">
        <div className="grid size-24 place-items-center rounded-[28px] bg-naranja-suave text-naranja animate-flotar">
          <Huella className="size-12" />
        </div>
        <h2 className="mt-6 font-titulo text-2xl font-extrabold">Muy pronto</h2>
        <p className="mt-2 max-w-md text-secundario">{descripcion}</p>
      </div>
    </section>
  );
}
