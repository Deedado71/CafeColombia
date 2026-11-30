# CaféHuila

Prototipo web multipágina para que cada caficultor de Pitalito (Huila) siga sus fincas y lotes de la cosecha a la taza, vea el perfil sensorial probable de su café y compare sus decisiones de proceso con la evidencia del metaanálisis multisensorial.

Lo construí como parte de mi Proyecto de Desarrollo Profesional en la Universidad de los Andes (asesores: Diego Pradilla y Juliana Quintana Rojas). Une la cata participativa RATA de seis cafés de Pitalito, las mediciones de lengua electrónica y absorbancia a 420 nm, y los modelos de optimización de campo del documento final.

![Panel del caficultor](docs/capturas/panel.jpg)

## Qué hace

| Página | Para qué sirve |
|---|---|
| `index.html` | Portada y botón «Probar con datos de Pitalito», que crea una cuenta de demostración con los seis cafés del panel. |
| `cuenta.html` | Crear cuenta o ingresar. Una cuenta por caficultor, protegida con contraseña. |
| `panel.html` | Resumen de la finca: lotes, gusto medio, avance por etapas, crecimiento por cosecha y alertas del proceso. |
| `fincas.html` | Datos de campo: vereda, altitud, sombra y árbol de sombra, cobertura, suelo, análisis de suelo (fecha, pH, materia orgánica) y exposición. |
| `lotes.html` / `lote.html` | Registro por etapas: cosecha, fermentación, secado, tueste, cata y medición instrumental. |
| `prediccion.html` | Perfil de ocho familias estimado por finca y proceso, o por lengua electrónica + A420, y escenarios de proceso × tueste ordenados por índice de gusto. |
| `rueda.html` | Rueda participativa del documento (4 categorías, 8 familias, 28 descriptores) general o por café, que crece con las experiencias registradas, y el perfil de cada lote con las notas propias del caficultor. |
| `recomendaciones.html` | Guía por etapa con las referencias del proyecto y la proyección de suelo: análisis de suelo, bacterias fijadoras de nitrógeno, árboles de sombra y coberturas leguminosas. |
| `experiencias.html` | Experiencias por café y marca: las 215 voces del panel RATA (palabra, recuerdo, gusto, si lo disfrutó y si lo compraría) y los registros de caficultores, expertos y consumidores, con modo cata para registrar a varias personas en un dispositivo y exportación al formato de la plantilla de la rueda. Incluye la rueda general de Pitalito y la rueda de cada café. |
| `evidencia.html` | Qué tan bien leen los instrumentos a un panel, sentido por sentido, según el metaanálisis. |
| `instrumentos.html` | Lo que medí en Pitalito y lo que falta por sentido: nariz electrónica sin modelo, tribómetro en propuesta (sin construir), NIR, cromatografía, visión artificial, acústica y EEG de la literatura, y la hoja de ruta. |
| `ajustes.html` | Respaldo JSON, exportación CSV, cambio de contraseña y borrado de la cuenta. |
| `acerca.html` | Modelos, límites, seguridad y referencias. |

## Los modelos y sus límites

- **Estimador por finca:** perfil base por variedad ajustado por proceso, tueste y altitud. Bourbon, Geisha y Papayo salen del panel; las demás variedades son aproximaciones.
- **Modelo instrumental (PLS):** ocho canales de la lengua y A420. R² = 0,97 dentro de la muestra, pero negativo al dejar un café fuera; con seis cafés no predice todavía.
- **Índice de gusto:** orientativo de 1 a 10, con un equivalente lineal tipo SCA. No está calibrado contra catadores Q.
- **Optimización:** recorre las combinaciones de proceso y tueste sobre el estimador. Será confiable cuando el modelo se valide con unos 50 cafés.

Las fechas de cosecha y los detalles de fermentación de la cuenta de demostración son ilustrativos y así lo indica la interfaz; los atributos de cata, el gusto y las familias son los del panel.

## Cuentas y seguridad

Las cuentas de los caficultores no usan servidor: cada una se guarda cifrada (PBKDF2 + AES-GCM-256) en el navegador donde se creó. Lo único que va a un servidor (Supabase) son las experiencias que alguien decide compartir, que se publican solo después de que el administrador las aprueba, y un conteo de visitas por página y día, sin cookies ni datos personales. El detalle de controles, pruebas y límites está en [SEGURIDAD.md](SEGURIDAD.md). Resumen de la última corrida:

- 55/55 pruebas funcionales de punta a punta, con un Supabase simulado.
- 43/43 pruebas de seguridad (XSS almacenado, CSP, cifrado en reposo, aislamiento entre cuentas, fuerza bruta, enumeración, sesión, importación maliciosa, inyección en CSV, comentarios en Experiencias, respuestas maliciosas del servidor, claves y sesión del administrador).
- ESLint con `no-unsanitized` y `security`: 0 errores.

## Experiencias compartidas y administración (Supabase)

1. En Supabase, **SQL Editor → New query**: pegar [`supabase/esquema.sql`](supabase/esquema.sql) y pulsar **Run**. Crea las tablas, las reglas de seguridad por fila (RLS) y las funciones `enviar_experiencia`, `moderar_experiencia`, `borrar_experiencia` y `registrar_visita`.
2. **Authentication → Users → Add user → Create new user**: correo y contraseña del administrador, con *Auto Confirm User*.
3. Pegar [`supabase/administrador.sql`](supabase/administrador.sql) (con ese correo) y pulsar **Run**.
4. Recomendado: en **Authentication → Sign In / Providers**, desactivar *Allow new users to sign up*, para que nadie más cree cuentas en el proyecto.
5. Entrar a `admin.html` (no aparece en el menú) para moderar las experiencias y ver las visitas.

La página usa solo la clave **publicable** (`sb_publishable_…`), que está hecha para ir en el navegador. La clave secreta y la `service_role` nunca van en el código.

## Ejecutar en local

Solo hace falta un servidor estático (los módulos ES no cargan desde `file://`):

```bash
python3 -m http.server 8765 --bind 127.0.0.1
# abrir http://127.0.0.1:8765/
```

Pruebas:

```bash
npm install
npx playwright install chromium
npm test
npx eslint js
```

## Publicar en GitHub Pages

1. Suba el repositorio a GitHub (rama `main`).
2. En **Settings → Pages**, elija **Source: GitHub Actions**.
3. Cada push a `main` corre el análisis estático y las pruebas; si pasan, `.github/workflows/pages.yml` publica el sitio en `https://deedado71.github.io/CafeColombia/`.

## Estructura

```
*.html            páginas (generadas por tools/build_pages.py)
css/app.css       estilos y temas claro/oscuro
js/               módulos: util, crypto, session, auth, store, model, layout, charts, wheel, forms, demo
js/pages/         lógica de cada página
fonts/            Inter y Fraunces (SIL OFL), servidas desde el repositorio
tests/            e2e.mjs (funcionales) y seguridad.mjs (seguridad)
docs/capturas/    capturas de pantalla
```

Para regenerar las páginas después de editar plantillas: `python3 tools/build_pages.py`.

## Capturas

| Inicio | Lote | Rueda |
|---|---|---|
| ![](docs/capturas/inicio.jpg) | ![](docs/capturas/lote.jpg) | ![](docs/capturas/rueda.jpg) |
| **Predicción** | **Evidencia** | **Instrumentos** |
| ![](docs/capturas/prediccion.jpg) | ![](docs/capturas/evidencia.jpg) | ![](docs/capturas/instrumentos.jpg) |
| **Experiencias** | **Administración** | |
| ![](docs/capturas/experiencias.jpg) | ![](docs/capturas/admin.jpg) | |

## Licencia

Código bajo licencia MIT. Fuentes bajo SIL Open Font License.
