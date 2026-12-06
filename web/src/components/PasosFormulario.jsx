export default function PasosFormulario({ pasos, actual, onCambiar }) {
  return (
    <nav aria-label="Progreso del formulario" className="mb-7">
      <div className="mb-3 flex items-center justify-between gap-4 text-sm font-bold text-secundario">
        <span>Paso {actual + 1} de {pasos.length}</span>
        <span className="rounded-full bg-naranja-suave px-3 py-1 text-naranja-oscuro">{pasos[actual]}</span>
      </div>
      <ol className="flex items-center">
        {pasos.map((paso, indice) => (
          <li key={paso} className={`flex min-w-0 items-center gap-2 ${indice < pasos.length - 1 ? 'flex-1' : ''}`}>
            <button
              type="button"
              disabled={!onCambiar || indice >= actual}
              onClick={() => onCambiar?.(indice)}
              aria-current={indice === actual ? 'step' : undefined}
              aria-label={indice < actual ? `Volver a ${paso}` : paso}
              className={`group flex min-w-0 shrink-0 items-center gap-2 rounded-xl text-left ${indice < actual && onCambiar ? 'hover:text-naranja-oscuro' : ''}`}
            >
              <span
                className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-black transition-colors ${
                  indice <= actual
                    ? 'bg-naranja text-white shadow-clay-sm'
                    : 'border-[3px] border-borde bg-superficie text-secundario'
                }`}
              >
                {indice < actual ? '✓' : indice + 1}
              </span>
              <span className={`hidden truncate text-sm font-bold sm:block ${indice === actual ? 'text-tinta' : 'text-secundario'} ${indice < actual && onCambiar ? 'group-hover:text-naranja-oscuro group-hover:underline' : ''}`}>
                {paso}
              </span>
            </button>
            {indice < pasos.length - 1 && (
              <span className={`mx-2 h-1 min-w-8 flex-1 rounded-full ${indice < actual ? 'bg-naranja' : 'bg-borde'}`} />
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function NavegacionPasos({ anterior, siguiente, textoSiguiente = 'Siguiente' }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t-[3px] border-borde pt-5">
      {anterior ? (
        <button
          type="button"
          onClick={anterior}
          className="h-12 rounded-2xl border-[3px] border-borde bg-superficie px-5 font-extrabold text-secundario transition hover:border-naranja/60 hover:text-naranja-oscuro"
        >
          Anterior
        </button>
      ) : <span />}
      <button
        type="button"
        onClick={siguiente}
        className="boton-principal h-12 px-6 font-extrabold"
      >
        {textoSiguiente} <span aria-hidden="true">→</span>
      </button>
    </div>
  );
}
