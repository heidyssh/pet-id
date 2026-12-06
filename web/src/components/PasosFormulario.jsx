export default function PasosFormulario({ pasos, actual }) {
  return (
    <nav aria-label="Progreso del formulario" className="mb-6">
      <div className="mb-2 flex items-center justify-between text-xs font-bold text-secundario">
        <span>Paso {actual + 1} de {pasos.length}</span>
        <span>{pasos[actual]}</span>
      </div>
      <ol className="flex items-center gap-2">
        {pasos.map((paso, indice) => (
          <li key={paso} className="flex flex-1 items-center gap-2">
            <span
              aria-current={indice === actual ? 'step' : undefined}
              className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-black transition-colors ${
                indice <= actual
                  ? 'bg-naranja text-white shadow-clay-sm'
                  : 'border-[3px] border-borde bg-superficie text-secundario'
              }`}
            >
              {indice < actual ? '✓' : indice + 1}
            </span>
            {indice < pasos.length - 1 && (
              <span className={`h-1 flex-1 rounded-full ${indice < actual ? 'bg-naranja' : 'bg-borde'}`} />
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
