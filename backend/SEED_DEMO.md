# Datos de prueba en Render

El seed de demostraciÃ³n crea o actualiza datos sin duplicarlos. EstÃ¡ separado
del seed normal para que las cuentas de prueba no aparezcan accidentalmente en
cada entorno.

## Datos incluidos

| Perfil | Correo |
|---|---|
| Ciudadano | `ciudadano.demo@petid.test` |
| Veterinaria | `veterinaria.demo@petid.test` |
| Refugio | `refugio.demo@petid.test` |
| Administrador | `admin.demo@petid.test` |

TambiÃ©n crea:

- `ClÃ­nica PetID Demo`, verificada y vinculada a la cuenta veterinaria.
- `Refugio PetID Demo`, verificado y vinculado a la cuenta del refugio.
- `Coco`, mascota del ciudadano con cÃ³digo `CLIN-C0C0A11DA2026001`.
- `Luna`, mascota del refugio con una publicaciÃ³n de adopciÃ³n disponible.

Todas las cuentas usan la contraseÃ±a configurada en la variable secreta
`DEMO_SEED_PASSWORD`. El comando exige al menos 12 caracteres, mayÃºscula,
minÃºscula, nÃºmero y sÃ­mbolo. La contraseÃ±a nunca se imprime en los logs.

## Ejecutarlo en Render

1. En **Environment**, agrega `DEMO_SEED_PASSWORD` como secreto.
2. Si el plan dispone de **Shell**, ejecuta desde `backend/`:

   ```bash
   pnpm db:migrate
   pnpm db:seed:demo
   ```

3. Si el servicio gratuito no ofrece Shell, cambia temporalmente **Start
   Command** por:

   ```bash
   pnpm db:migrate && pnpm db:seed:demo && pnpm start
   ```

4. Despliega una vez y confirma en los logs el mensaje
   `Datos demo creados o actualizados correctamente`.
5. Restaura **Start Command** a:

   ```bash
   pnpm db:migrate && pnpm start
   ```

El seed puede repetirse: reutiliza los mismos correos, organizaciones, mascotas
y publicaciÃ³n. Si cambia `DEMO_SEED_PASSWORD`, actualiza las cuatro contraseÃ±as
e invalida sus tokens anteriores.

Estas cuentas tienen permisos reales, incluida la cuenta administradora. Deben
eliminarse o desactivarse antes de usar PetID con usuarios reales.
