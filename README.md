# Voz de Origen

Página web del Proyecto de Desarrollo Profesional de David Felipe González Pérez en la Universidad de los Andes (asesores: Diego Pradilla y Juliana Quintana Rojas). Antes se llamaba CaféHuila; el repositorio conserva el nombre CafeColombia.

Prototipo web multipágina donde el café del Huila se cuenta por quien lo cultiva, lo cata y lo toma. Cada caficultor sigue sus fincas y lotes de la cosecha a la taza y publica su café; los expertos lo catan con la hoja del panel RATA; los consumidores cuentan si les gustó y si lo comprarían; y el caficultor recibe todo en su panel para mejorar su próximo lote.

Lo construí como parte de mi Proyecto de Desarrollo Profesional en la Universidad de los Andes (asesores: Diego Pradilla y Juliana Quintana Rojas). Une la cata participativa RATA de seis cafés de Pitalito, las mediciones de lengua electrónica y absorbancia a 420 nm, y los modelos de optimización de campo del documento final.

![Panel del caficultor](docs/capturas/panel.jpg)

## El ciclo y los tres tipos de cuenta

| Cuenta | Qué ve en el menú | Qué hace en el ciclo |
|---|---|---|
| **Caficultor o productor** | Panel, Fincas, Lotes, Predicción, Rueda, Experiencias, Guía, Evidencia | Registra fincas, lotes y cafés; publica su café o su marca; recibe en «Lo que dicen de sus cafés» las catas de expertos y las experiencias de consumidores (gusto, compra, palabras y recuerdos). |
| **Experto** (catador, barista, tostador) | Mis catas, Cafés, Rueda, Evidencia, Instrumentos | Cata cualquier café con los 9 atributos de la hoja del panel (1 a 9), hasta 8 de sus 31 notas, lo que percibió en nariz, lengua y boca y los defectos; ve su calibración frente al panel de Pitalito y las notas que más marca. |
| **Consumidor** | Mis cafés, Cafés, Rueda | Cuenta su experiencia (palabra, recuerdo, gusto, si lo compraría) o cata el café con la misma hoja, con sus propias palabras por sentido y los defectos que note; ve su rueda de gustos y cafés que le podrían gustar según lo que le gustó. |
| **Sin cuenta** | Inicio, Experiencias, Evidencia, Instrumentos, Acerca | Puede leer todo lo publicado y contar una experiencia, que se publica después de la revisión. |

Los caficultores también pueden catar. Cada grupo (expertos, consumidores, productores) tiene su propia media en la tabla de catas, para que las catas de unos no muevan las de otros.

El administrador revisa en `admin.html` los cafés, catas y experiencias antes de publicarlos, y ve las visitas por página.

## Qué hace

| Página | Para qué sirve |
|---|---|
| `index.html` | Portada y botón «Probar con datos de Pitalito», que crea una cuenta de demostración con los seis cafés del panel. |
| `cuenta.html` | Crear cuenta (caficultor, experto o consumidor) o ingresar, con contraseña. |
| `panel.html` | Según el tipo de cuenta: finca, lotes, alertas y retroalimentación (caficultor); catas y calibración (experto); cafés probados, rueda de gustos y recomendaciones (consumidor). |
| `fincas.html` | Datos de campo: vereda, altitud, sombra y árbol de sombra, cobertura, suelo, análisis de suelo (fecha, pH, materia orgánica) y exposición. |
| `lotes.html` / `lote.html` | Registro por etapas: cosecha, fermentación, secado, tueste, cata y medición instrumental. |
| `prediccion.html` | Perfil de ocho familias estimado por finca y proceso, o por lengua electrónica + A420, y escenarios de proceso × tueste ordenados por índice de gusto. |
| `rueda.html` | Rueda participativa del documento (4 categorías, 8 familias, 28 descriptores) general o por café, que crece con las experiencias registradas, y el perfil de cada lote con las notas propias del caficultor. |
| `recomendaciones.html` | Guía por etapa con las referencias del proyecto y la proyección de suelo: análisis de suelo, bacterias fijadoras de nitrógeno, árboles de sombra y coberturas leguminosas. |
| `experiencias.html` | Experiencias por café y marca: las 215 voces del panel RATA (palabra, recuerdo, gusto, si lo disfrutó y si lo compraría) y los registros de caficultores, expertos y consumidores, con modo cata para registrar a varias personas en un dispositivo y exportación al formato de la plantilla de la rueda. Incluye la rueda general de Pitalito y la rueda de cada café. |
| `evidencia.html` | Qué tan bien leen los instrumentos a un panel, sentido por sentido, según el metaanálisis. |
| `taza.html` | Su taza: a qué sabrá su café, si le va a gustar, cómo servirlo, frente al mundo y paisaje sonoro. |
| `instrumentos.html` | Lo que medí en Pitalito y lo que falta por sentido, con una guía de cómo medir la vista y con qué equipos (UV-Vis a 420 nm, colorímetro CIELAB, analizador de tueste, visión artificial): nariz electrónica sin modelo, tribómetro en propuesta (sin construir), NIR, cromatografía, visión artificial, acústica y EEG de la literatura, y la hoja de ruta. |
| `ajustes.html` | Perfil y tipo de cuenta, respaldo JSON, exportación CSV, cambio de contraseña y borrado de la cuenta. |
| `acerca.html` | Modelos, límites, seguridad y referencias. |
| `privacidad.html` | Política de tratamiento de datos (Ley 1581 de 2012). |
| `admin.html` | Moderación y visitas (contraseña + código de app autenticadora). No aparece en el menú. |

## Su taza: predicciones para quien toma café

`taza.html` no necesita cuenta. Con lo que dice la bolsa (variedad, proceso, tueste y altitud), o eligiendo uno de los seis cafés del panel, predice:

- **¿A qué sabrá?** El perfil de las ocho familias, las notas que puede buscar y el café del panel de Pitalito más parecido (correlación entre perfiles).
- **¿Me va a gustar?** El gusto global con el modelo del panel: 3,17 + 0,34·dulzor − 0,29·amargor + 0,19·aroma + 0,21·cuerpo (modelo mixto, 246 hojas; dejando cada café fuera, error medio de 0,22 puntos). Con una cuenta y 3 catas o más, aprende cuánto pesa cada atributo para esa persona (regresión ridge que parte del modelo del panel) y ordena los seis cafés según su gusto.
- **Cómo servirlo.** Qué cambia con la temperatura (Chapko y Seo, 2019), el ruido (Bravo-Moncayo et al., 2020), el color de la taza (Van Doorn et al., 2014) y el tueste (Akiyama et al., 2008; Yeager et al., 2022).
- **Frente al mundo.** Un eje de frutal-floral a tostado-nueces con las firmas químicas de otros orígenes (Yener et al., 2015; Akiyama et al., 2008) y los seis cafés de Pitalito. El léxico mundial de sabores del café empezó con 13 cafés de Pitalito (Chambers et al., 2016).
- **Paisaje sonoro.** Sonido generado en el navegador: agudo y suave para lo dulce, grave para lo amargo (Crisinel et al., 2012), para escuchar antes o durante la cata (Wang, Spence y Knoeferle, 2020).

Todas son predicciones exploratorias y la página lo dice: el modelo de gusto sale de seis cafés, y las firmas de otros orígenes se traducen a familias de sabor de forma aproximada.

## Lo que perciben las personas

La nariz y la lengua electrónicas no detectan todo, y cada persona percibe distinto. Por eso cada cata acepta, además de las notas de la hoja:

- **Por sentido:** hasta 4 cosas por sentido, escritas con las propias palabras: lo que se ve en la taza (vista: color, claridad, crema, aceites), olores y aromas (nariz), sabores (lengua) y sensaciones (boca). Lo de la vista no suma a la rueda, porque ahí «caramelo» es un color y no un sabor.
- **Defectos:** fermentado, moho, sucio, químico, papa, quemado, rancio, verde o astringente, cada uno leve, medio o fuerte.

En la página de cada café, «Lo que percibieron las personas» los agrupa por sentido, cuenta cuántas personas los dijeron y de qué grupo, y marca como «nuevo» lo que no está en la rueda. Lo escrito a mano pasa por la revisión del administrador antes de publicarse.

**Rueda de cada café:** cada rueda tiene su propia escala (el descriptor más marcado tiene el color más fuerte; lo que nadie marcó queda en gris) y muestra en cada segmento el porcentaje de hojas del panel que lo marcaron.

**Proyección:** el siguiente proyecto es aprender patrones por sentido (nariz, lengua, boca, oído y vista) que estimen el perfil de un café sin medirlo todo cada vez. Las catas ya se guardan con atributos, notas, sentidos, defectos y grupo para poder entrenarlos.

## Los modelos y sus límites

- **Estimador por finca:** perfil base por variedad ajustado por proceso, tueste y altitud. Bourbon, Geisha y Papayo salen del panel; las demás variedades son aproximaciones.
- **Modelo instrumental (PLS):** ocho canales de la lengua y A420. R² = 0,97 dentro de la muestra, pero negativo al dejar un café fuera; con seis cafés no predice todavía.
- **Índice de gusto:** orientativo de 1 a 10, con un equivalente lineal tipo SCA. No está calibrado contra catadores Q.
- **Optimización:** recorre las combinaciones de proceso y tueste sobre el estimador. Será confiable cuando el modelo se valide con unos 50 cafés.

Las fechas de cosecha y los detalles de fermentación de la cuenta de demostración son ilustrativos y así lo indica la interfaz; los atributos de cata, el gusto y las familias son los del panel.

## Cuentas y seguridad

Las cuentas no usan servidor: cada una se guarda cifrada (PBKDF2 + AES-GCM-256) en el navegador donde se creó. Al crearla se entrega un código de recuperación de 20 letras y números: con él se pone una contraseña nueva, o se encuentra el usuario olvidado, sin perder los datos. Lo único que va a un servidor (Supabase) es lo que alguien decide compartir (cafés, catas y experiencias, que se publican solo después de que el administrador los aprueba) y un conteo de visitas por página y día, sin cookies ni datos personales. El detalle de controles, pruebas y límites está en [SEGURIDAD.md](SEGURIDAD.md). Resumen de la última corrida:

- 62/62 pruebas funcionales de punta a punta, con un Supabase simulado.
- 63/63 pruebas de seguridad: código de recuperación, XSS almacenado, CSP y Trusted Types, cifrado en reposo, aislamiento entre cuentas, fuerza bruta, enumeración, sesión, importación maliciosa, inyección en CSV, respuestas maliciosas del servidor, claves y sesión del administrador.
- 48/48 pruebas del ciclo con las tres cuentas (catas por grupo, sentidos y defectos) y el administrador con doble factor (incluida la recuperación de su contraseña).
- 7/7 propiedades de fuzzing (fast-check, 400 entradas cada una) y 40/40 pruebas de calidad (accesibilidad WCAG 2.1 AA, enlaces, móvil, metadatos y peso).
- 47/47 pruebas de las reglas de Supabase en PostgreSQL 16, y una sonda contra el proyecto real.
- ESLint con `no-unsanitized` y `security`: 0 errores. `npm audit`: 0 vulnerabilidades.

## Experiencias compartidas y administración (Supabase)

1. En Supabase, **SQL Editor → New query**: pegar [`supabase/esquema.sql`](supabase/esquema.sql) y pulsar **Run**. Crea las tablas, las reglas de seguridad por fila (RLS) y las funciones `enviar_experiencia`, `publicar_cafe`, `moderar_*`, `borrar_*` y `registrar_visita`. Se puede volver a correr sin perder datos.
2. **Authentication → Users → Add user → Create new user**: correo y contraseña del administrador, con *Auto Confirm User*.
3. Pegar [`supabase/administrador.sql`](supabase/administrador.sql) (con ese correo) y pulsar **Run**.
4. Recomendado: en **Authentication → Sign In / Providers**, desactivar *Allow new users to sign up*, para que nadie más cree cuentas en el proyecto.
5. Si ya tenía instalado el esquema, vuelva a correr `esquema.sql` cuando haya cambios: agrega las columnas nuevas (versión 3: sentidos y defectos) sin perder datos. Mientras no lo haga, la página sigue mostrando lo publicado, pero sin esa información.
6. En **Authentication → URL Configuration**, poner como *Site URL* `https://deedado71.github.io/CafeColombia/admin.html` y agregarla en *Redirect URLs*, para que el correo de «¿Olvidó la contraseña?» vuelva a la página.
7. Entrar a `admin.html`. La primera vez muestra un código QR para registrar una app autenticadora (Google Authenticator, Microsoft Authenticator, Authy…); desde entonces pide la contraseña y el código de 6 dígitos.
8. En GitHub, **Actions → Sonda contra Supabase → Run workflow** comprueba las reglas contra el proyecto real. Después, en `admin.html → Mantenimiento`, borre los registros «prueba-automatica» que deja.

La página usa solo la clave **publicable** (`sb_publishable_…`), que está hecha para ir en el navegador. La clave secreta y la `service_role` nunca van en el código.

## Ejecutar en local

Solo hace falta un servidor estático (los módulos ES no cargan desde `file://`):

```bash
python3 -m http.server 8765 --bind 127.0.0.1
# abrir http://127.0.0.1:8765/
```

Pruebas:

```bash
npm ci
npx playwright install chromium
npm run lint      # ESLint con no-unsanitized y security
npm test          # e2e, seguridad, ciclo, fuzzing y calidad (con un Supabase simulado)
npm run test:sql  # reglas de supabase/esquema.sql en un PostgreSQL local (PGHOST, PGUSER…)
npm run sonda     # reglas contra el proyecto real de Supabase
```

## Publicar en GitHub Pages

1. Suba el repositorio a GitHub (rama `main`).
2. En **Settings → Pages**, elija **Source: GitHub Actions**.
3. Cada push a `main` corre `npm audit`, ESLint, las reglas SQL en PostgreSQL 16, las cinco suites de Playwright y gitleaks sobre todo el historial; si todo pasa, `.github/workflows/pages.yml` publica el sitio en `https://deedado71.github.io/CafeColombia/` y después corre un escaneo pasivo de OWASP ZAP. CodeQL analiza el código en cada cambio y cada lunes, y Dependabot propone actualizaciones semanales.

## Estructura

```
*.html            páginas (generadas por tools/build_pages.py)
css/app.css       estilos y temas claro/oscuro
js/               módulos: util, crypto, session, auth, store, model, layout, charts, wheel, forms, demo
js/pages/         lógica de cada página
fonts/            Inter y Fraunces (SIL OFL), servidas desde el repositorio
tests/            e2e, seguridad, ciclo (tres cuentas + admin), fuzz (fast-check), calidad (axe, enlaces, móvil) y nube-falsa (Supabase simulado)
supabase/         esquema.sql, administrador.sql y pruebas/ (reglas en PostgreSQL)
tools/            build_pages.py, probar_sql.sh y sonda_supabase.mjs
docs/capturas/    capturas de pantalla
```

Para regenerar las páginas después de editar plantillas: `python3 tools/build_pages.py`.

## Capturas

| Inicio | Lote | Rueda |
|---|---|---|
| ![](docs/capturas/inicio.jpg) | ![](docs/capturas/lote.jpg) | ![](docs/capturas/rueda.jpg) |
| **Predicción** | **Evidencia** | **Instrumentos** |
| ![](docs/capturas/prediccion.jpg) | ![](docs/capturas/evidencia.jpg) | ![](docs/capturas/instrumentos.jpg) |
| **Experiencias** | **Administración** | **Café en el ciclo** |
| ![](docs/capturas/experiencias.jpg) | ![](docs/capturas/admin.jpg) | ![](docs/capturas/ciclo_cafe.jpg) |
| **Panel del experto** | **Panel del consumidor** | **Rueda de un café** |
| ![](docs/capturas/experto.jpg) | ![](docs/capturas/consumidor.jpg) | ![](docs/capturas/rueda_cafe.jpg) |
| **Catas por grupo** | **Lo que percibieron las personas** | |
| ![](docs/capturas/catas_por_grupo.jpg) | ![](docs/capturas/percibido.jpg) | |

## Licencia

Código bajo licencia MIT. Fuentes bajo SIL Open Font License.
