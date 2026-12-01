# Seguridad de Voz de Origen

Este documento resume cómo protegí las cuentas de caficultores, expertos y consumidores y lo que se comparte en Voz de Origen, qué pruebas corrí y qué límites tiene todavía el prototipo.

## Modelo de amenazas

Voz de Origen es un sitio estático (GitHub Pages). Las cuentas no tienen servidor: cada una vive cifrada en el navegador donde se creó. El único servidor es Supabase, para los cafés, catas y experiencias que se comparten (con moderación) y el conteo de visitas. Las amenazas que cubrí son:

1. Otra persona que usa el mismo computador o celular y abre las herramientas del navegador.
2. Texto malicioso guardado en un campo (nombre de finca, notas, código de lote, comentarios y marcas en Experiencias) que intente ejecutar código (XSS almacenado).
3. Un respaldo JSON manipulado que se importe en la cuenta.
4. Un archivo CSV exportado que se abra en Excel y ejecute fórmulas.
5. Adivinar contraseñas por fuerza bruta desde la pantalla de ingreso.
6. Averiguar qué usuarios existen en el dispositivo.
7. Scripts de terceros o recursos externos cargados en la página.
8. Alguien que use la clave publicable de Supabase para leer lo que no debe, publicar sin moderación, hacerse administrador o llenar la base de datos.
9. Un servidor que devuelva datos malformados o con HTML.
10. Alguien que robe la contraseña del administrador.
11. Un usuario que manipule el formulario para hacerse pasar por otro tipo de cuenta (por ejemplo, un consumidor que publique como catador).
12. Que se publiquen datos personales sin autorización (Ley 1581 de 2012).

## Controles

| Control | Implementación |
|---|---|
| Contraseñas | Mínimo 10 caracteres, letras y números, sin el nombre de usuario y fuera de una lista de contraseñas comunes. Usuarios reservados (`__proto__`, `constructor`) rechazados. |
| Derivación de clave | PBKDF2-SHA-256 con 310 000 iteraciones y sal aleatoria de 16 bytes. La contraseña nunca se guarda. |
| Cifrado en reposo | AES-GCM-256 con IV aleatorio de 12 bytes. El identificador del usuario va como dato adicional autenticado, así que una bóveda copiada de otra cuenta no abre. |
| Cifrado en sobre | La bóveda se cifra con una clave de datos aleatoria de 256 bits. Esa clave se guarda dos veces, envuelta con AES-GCM: una con la clave derivada de la contraseña y otra con la derivada del código de recuperación (cada una con su sal y su dato adicional, `uid|clave` y `uid|recuperacion`). Cambiar la contraseña solo vuelve a envolver la clave de datos. Las cuentas creadas antes se migran al ingresar. |
| Código de recuperación | 20 símbolos Crockford base32 (100 bits de azar, sin I, L, O ni U para evitar confusiones), derivados con PBKDF2 igual que la contraseña. Se muestra una sola vez al crear la cuenta, no queda guardado en el navegador y se cambia por uno nuevo cada vez que se usa o se genera en «Cuenta» (pide la contraseña actual). Con él se pone una contraseña nueva y, si se deja el usuario en blanco, se encuentra la cuenta del dispositivo. Mismo mensaje genérico ante un código errado y bloqueo tras 5 fallos. |
| Sesión | La clave AES se guarda en IndexedDB como `CryptoKey` no extraíble. Vence tras 30 min sin actividad o 12 h en total. Salir la borra; las cuentas de demostración se eliminan al salir. |
| Fuerza bruta | Tras 5 fallos, espera de 30 s que se duplica en cada intento hasta 15 min. |
| Enumeración | El mismo mensaje para usuario inexistente o contraseña errónea; con usuario inexistente se deriva igual una clave PBKDF2 para que el tiempo no lo delate. |
| XSS | Todo el DOM se construye con `createElement` y `textContent`. No hay `innerHTML`, `eval` ni `new Function` en el código. Los enlaces solo aceptan `https://` o páginas internas. |
| CSP | `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://risofzqdgtksjctjemfb.supabase.co; form-action 'none'; base-uri 'none'; require-trusted-types-for 'script'; trusted-types 'none'`. Sin scripts ni estilos en línea; las fuentes van en el repositorio; la única conexión externa es el proyecto de Supabase. |
| Trusted Types | Con `trusted-types 'none'` el navegador rechaza cualquier asignación de texto a `innerHTML`, al texto o al `src` de un `<script>`, aunque un error futuro del código lo intentara. |
| Supabase: claves | El navegador solo tiene la clave publicable, enviada en la cabecera `apikey`. Una prueba revisa que el código no contenga `sb_secret_`, `service_role` ni JWT. |
| Supabase: RLS | RLS activado en las cinco tablas. El público solo lee cafés y experiencias con estado `aprobada`; las pendientes, las visitas y la tabla de límites solo las ve un administrador con doble factor (o nadie). Se revocaron `insert`, `update` y `delete` directos para `anon` y `authenticated`. |
| Supabase: escritura | Solo por funciones `security definer` con `search_path` vacío. `enviar_experiencia` exige el consentimiento, valida café, rol, familia, respuesta de compra y longitudes, guarda solo los 9 atributos de la cata (enteros de 1 a 9) y solo notas de la hoja (máximo 8), quita caracteres de control y deja todo en `pendiente` (un campo `estado` enviado se ignora). `publicar_cafe` no deja sobrescribir un café ya enviado ni suplantar los del panel. `registrar_visita` solo acepta las páginas del sitio. |
| Supabase: abuso | Máximo 6 envíos cada 10 minutos por origen y 300 por hora en total. El origen se toma de `cf-connecting-ip`, que pone Cloudflare delante de Supabase y el cliente no puede falsificar; `X-Forwarded-For` solo se usa entera como respaldo, porque su primer valor sí lo inventa el cliente. Se guarda una huella md5, nunca la IP, y se borra al día. |
| Administrador | Ingresa en `admin.html` (sin enlace en el menú y con `noindex`) con su cuenta de Supabase Auth **y** un código de 6 dígitos de una app autenticadora (TOTP). `es_admin()` exige que la sesión sea `aal2`: con solo la contraseña no se puede moderar ni leer pendientes. Los tokens viven solo en memoria de la pestaña, vencen a la hora y no se guardan en `localStorage`, `sessionStorage` ni IndexedDB; el QR y la clave del factor se borran de la página al entrar. Si olvida la contraseña, «¿Olvidó la contraseña?» pide a Supabase un enlace por correo que vuelve a `admin.html`; el token del enlace se lee del fragmento, se borra de la barra de direcciones y, con el doble factor activo, exige el código de la app (sesión `aal2`) antes de aceptar la contraseña nueva. |
| Tipos de cuenta | El tipo (caficultor, experto, consumidor) va cifrado en la bóveda y en la sesión; decide el menú, el panel y los roles con que se puede publicar. Un rol fuera de los permitidos para la cuenta se rechaza aunque se manipule el formulario. El formulario de cata solo existe para cuentas de experto. |
| Consentimiento | Compartir exige marcar la autorización de tratamiento de datos, que enlaza a `privacidad.html` (Ley 1581 de 2012 y Decreto 1377 de 2013). El servidor rechaza cualquier envío sin `acepta: "si"`. |
| Catas con texto libre | Lo percibido por sentido se limita a vista, nariz, lengua y boca, hasta 4 términos de 30 caracteres cada uno, en minúsculas y sin caracteres de control; los defectos, a una lista fija de 9 con intensidad entera de 1 a 3. Se valida igual en el navegador (`normalizarSentidos`, `normalizarDefectos`), en la función `enviar_experiencia` y otra vez al mostrar lo que llega del servidor. El administrador ve ese texto antes de publicarlo. Cualquier tipo de cuenta puede catar, pero su rol sale del tipo de cuenta y cada grupo se resume aparte. |
| Datos del servidor | Antes de mostrarse, cada café y cada experiencia pasan por `limpiarCafe` y `limpiarCompartida`: identificadores con formato válido, textos recortados, puntajes y notas filtrados y listas cerradas; lo que no cumple se descarta. Todo se pinta con `textContent`. |
| Visitas | Una fila por página y día, sin cookies, IP ni identificadores. No se cuentan si el navegador envía *Do Not Track* o *Global Privacy Control*. |
| Referer | `no-referrer` en todas las páginas. |
| Importación | Cada respaldo pasa por normalizadores con rangos (altitud 0 a 3500 m, temperatura de fermentación 0 a 60 °C, humedad 5 a 25 %, etc.), listas cerradas de opciones, textos recortados y claves tomadas solo de listas fijas. Máximo 5 MB, 200 fincas, 2000 lotes y 500 notas. |
| CSV | Las celdas que empiezan con `=`, `+`, `-`, `@`, tabulación o retorno de carro llevan un apóstrofo delante. |
| Encuadre | En github.io la página sale de cualquier marco que la contenga. |

## Pruebas dinámicas

Todas las suites abren Chromium sin interfaz con Playwright. Supabase se reemplaza por un servidor simulado (`tests/nube-falsa.mjs`) con las mismas reglas del esquema, incluidos el doble factor y el consentimiento.

### Ataques (`tests/seguridad.mjs`): 63/63 pasan (19 nuevas sobre el código de recuperación)

| Categoría | Prueba | Resultado |
|---|---|---|
| Autenticación | Rechaza contraseña corta | Pasa |
| Autenticación | Rechaza contraseña sin números | Pasa |
| Autenticación | Rechaza contraseña común | Pasa |
| Autenticación | Rechaza contraseña contiene el usuario | Pasa |
| Autenticación | Rechaza nombres reservados (__proto__, constructor) sin tocar Object.prototype | Pasa |
| Autenticación | Ingresar como "constructor" da el mensaje genérico | Pasa |
| XSS | Comentarios y marcas en Experiencias se muestran como texto | Pasa |
| XSS | Ninguna carga se ejecuta en 8 páginas | Pasa |
| XSS | Las cargas no crean elementos en el DOM | Pasa |
| XSS | El texto malicioso se muestra como texto literal | Pasa |
| XSS | Los enlaces rechazan el esquema javascript: | Pasa |
| CSP | Las 15 páginas declaran CSP estricta y no tienen scripts ni manejadores en línea | Pasa |
| CSP | Las páginas solo se conectan con el propio sitio y con el proyecto de Supabase | Pasa |
| CSP | Los formularios con contraseña y campos con nombre usan POST, nunca GET | Pasa |
| CSP | Trusted Types bloquea HTML y código inyectado (innerHTML, texto y src de script) | Pasa |
| CSP | Bloquea estilos en línea y no permite unsafe-eval ni unsafe-inline | Pasa |
| Cifrado | Ningún dato del caficultor aparece en claro en localStorage | Pasa |
| Cifrado | La bóveda es AES-GCM con IV de 12 bytes | Pasa |
| Cifrado | Se guarda sal aleatoria de 16 bytes y 310 000 iteraciones, nunca la contraseña | Pasa |
| Cifrado | La clave de sesión no se puede extraer | Pasa |
| CSV | Neutraliza fórmulas al exportar | Pasa |
| Aislamiento | Una cuenta nueva no ve los lotes de otra | Pasa |
| Aislamiento | La clave de una cuenta no descifra la bóveda de otra | Pasa |
| Integridad | Una bóveda copiada de otra cuenta no se acepta (datos adicionales ligados al usuario) | Pasa |
| Integridad | Un byte alterado en la bóveda impide abrirla (etiqueta GCM) | Pasa |
| Fuerza bruta | Tras 5 fallos bloquea incluso la contraseña correcta | Pasa |
| Enumeración | Mismo mensaje para usuario inexistente y contraseña errónea | Pasa |
| Enumeración | Tiempo de respuesta similar con y sin usuario (ambos derivan PBKDF2) | Pasa |
| Sesión | Ingresa con la contraseña correcta | Pasa |
| Sesión | La sesión vence tras 30 minutos de inactividad | Pasa |
| Sesión | Salir borra la clave de sesión | Pasa |
| Sesión | Las 8 páginas privadas exigen sesión | Pasa |
| Importación | Rechaza un respaldo con valores fuera de rango | Pasa |
| Importación | No contamina el prototipo de Object | Pasa |
| Importación | Rechaza experiencias de un café que no existe | Pasa |
| Importación | Recorta textos largos y reemplaza valores no permitidos | Pasa |
| Servidor | El código no contiene claves secretas (sb_secret, service_role ni JWT) | Pasa |
| Servidor | Descarta registros malformados y limpia los válidos antes de mostrarlos | Pasa |
| Servidor | Un HTML enviado desde el servidor se muestra como texto y no se ejecuta | Pasa |
| Servidor | Sin conexión con Supabase la página sigue mostrando el panel | Pasa |
| Servidor | La sesión del administrador no sobrevive a una recarga (vive solo en memoria) | Pasa |
| Servidor | Los tokens del administrador solo viajan a las rutas de administración | Pasa |
| Servidor | La clave publicable nunca va en la cabecera Authorization | Pasa |
| General | Sin errores de JavaScript ni diálogos durante las pruebas | Pasa |

### El ciclo con los tres tipos de cuenta (`tests/ciclo.mjs`): 48/48 pasan (incluye catas de consumidores con sentidos y defectos, medias por grupo y la recuperación de la contraseña del administrador)

| Prueba | Resultado |
|---|---|
| Caficultor: menú de finca (Fincas, Lotes, Predicción) | Pasa |
| Caficultor: su panel muestra fincas, lotes y «Lo que dicen de sus cafés» | Pasa |
| Caficultor: no publica sin aceptar el tratamiento de datos | Pasa |
| Caficultor: su café llega a Voz de Origen como pendiente | Pasa |
| Caficultor: el botón de publicar desaparece una vez enviado | Pasa |
| Público: un café pendiente no aparece en el catálogo | Pasa |
| Administrador: con el factor ya registrado solo pide el código | Pasa |
| Administrador: publica el café | Pasa |
| Público: el café aprobado aparece para todos | Pasa |
| Experto: menú propio (Mis catas, Cafés) sin fincas ni lotes | Pasa |
| Experto: su panel es el de catas | Pasa |
| Experto: el formulario de cata tiene los 9 atributos y las 31 notas | Pasa |
| Experto: exige al menos cinco atributos | Pasa |
| Experto: no deja marcar más de 8 notas | Pasa |
| Experto: la cata llega pendiente con puntajes y notas | Pasa |
| Experto: su panel lista sus catas en revisión | Pasa |
| Experto: calibración frente al panel en el café del estudio | Pasa |
| Experto: las notas que más marca | Pasa |
| Consumidor: menú propio (Mis cafés, Cafés) sin fincas ni catas | Pasa |
| Consumidor: antes de probar recibe los mejor calificados del panel | Pasa |
| Consumidor: no ve el formulario de cata de experto | Pasa |
| Consumidor: solo puede contar como consumidor | Pasa |
| Consumidor: si manipula el formulario para hacerse pasar por catador, se rechaza | Pasa |
| Consumidor: su experiencia se guarda y llega pendiente | Pasa |
| Consumidor: su panel lista sus cafés y su rueda de gustos | Pasa |
| Consumidor: le recomienda cafés que comparten lo que le gustó y que no ha probado | Pasa |
| Administrador: publica la cata y la experiencia | Pasa |
| Caficultor: recibe la cata del experto y la experiencia del consumidor | Pasa |
| Caficultor: ve las palabras y el recuerdo | Pasa |
| Café: la tabla de catas muestra la media de expertos | Pasa |
| Café: su rueda suma las notas de la cata (Caramelo •) | Pasa |
| Cuenta: cambiar de consumidor a experto cambia el menú y el panel | Pasa |
| Sin errores de JavaScript en el ciclo | Pasa |
| La clave publicable nunca va en Authorization | Pasa |

### Fuzzing (`tests/fuzz.mjs`, fast-check, 400 entradas por propiedad): 7/7 pasan

Textos con caracteres de control, HTML, comillas, unicode raro, `__proto__` y cadenas de 5000 caracteres, números extremos, listas y objetos anidados, contra los validadores que reciben datos de afuera y contra el pintado de la página.

| Propiedad | Resultado |
|---|---|
| limpiarCompartida nunca falla y solo deja datos válidos | Pasa |
| limpiarCafe nunca falla y solo deja cafés válidos | Pasa |
| normalizarExperiencia rechaza con RangeError o deja una experiencia válida | Pasa |
| normalizarBoveda (respaldos importados) rechaza o devuelve una bóveda sana | Pasa |
| Pintado: 25 respuestas al azar del servidor no rompen la página ni ejecutan HTML | Pasa |

### Calidad de publicación (`tests/calidad.mjs`): 40/40 pasan

Accesibilidad con axe-core (WCAG 2.1 A y AA, sin infracciones graves ni críticas) en las páginas públicas y en las de las tres cuentas, enlaces internos, móvil a 360 px, metadatos y peso.

| Prueba | Resultado |
|---|---|
| Accesibilidad WCAG 2.1 AA · index.html | Pasa |
| Accesibilidad WCAG 2.1 AA · experiencias.html | Pasa |
| Accesibilidad WCAG 2.1 AA · experiencias.html#cafe-g | Pasa |
| Accesibilidad WCAG 2.1 AA · experiencias.html#cafe-k7m2q9x4p1 | Pasa |
| Accesibilidad WCAG 2.1 AA · evidencia.html | Pasa |
| Accesibilidad WCAG 2.1 AA · instrumentos.html | Pasa |
| Accesibilidad WCAG 2.1 AA · acerca.html | Pasa |
| Accesibilidad WCAG 2.1 AA · cuenta.html | Pasa |
| Accesibilidad WCAG 2.1 AA · privacidad.html | Pasa |
| Accesibilidad WCAG 2.1 AA · 404.html | Pasa |
| Accesibilidad WCAG 2.1 AA · admin.html | Pasa |
| Accesibilidad WCAG 2.1 AA · caficultor · panel.html | Pasa |
| Accesibilidad WCAG 2.1 AA · caficultor · fincas.html | Pasa |
| Accesibilidad WCAG 2.1 AA · caficultor · lotes.html | Pasa |
| Accesibilidad WCAG 2.1 AA · caficultor · prediccion.html | Pasa |
| Accesibilidad WCAG 2.1 AA · caficultor · rueda.html | Pasa |
| Accesibilidad WCAG 2.1 AA · caficultor · recomendaciones.html | Pasa |
| Accesibilidad WCAG 2.1 AA · caficultor · ajustes.html | Pasa |
| Accesibilidad WCAG 2.1 AA · caficultor · experiencias.html#cafe-brn | Pasa |
| Accesibilidad WCAG 2.1 AA · caficultor · lote | Pasa |
| Accesibilidad WCAG 2.1 AA · experto · panel.html | Pasa |
| Accesibilidad WCAG 2.1 AA · experto · experiencias.html#cafe-g | Pasa |
| Accesibilidad WCAG 2.1 AA · experto · ajustes.html | Pasa |
| Accesibilidad WCAG 2.1 AA · consumidor · panel.html | Pasa |
| Accesibilidad WCAG 2.1 AA · consumidor · experiencias.html#cafe-g | Pasa |
| Accesibilidad WCAG 2.1 AA · consumidor · ajustes.html | Pasa |
| Enlaces internos: 15 destinos, ninguno roto | Pasa |
| Existe robots.txt | Pasa |
| Existe sitemap.xml | Pasa |
| Existe img/icono.svg | Pasa |
| Existe css/app.css | Pasa |
| El mapa del sitio lista las páginas públicas y no la de administración | Pasa |
| Todas las páginas tienen idioma, descripción y metadatos para compartir | Pasa |
| Cada página tiene un título distinto | Pasa |
| Móvil 360 px sin desborde · privacidad.html | Pasa |
| Móvil 360 px sin desborde · admin.html | Pasa |
| Móvil 360 px sin desborde · cuenta.html#crear | Pasa |
| Móvil 360 px sin desborde · experiencias.html#cafe-k7m2q9x4p1 | Pasa |
| Móvil 360 px sin desborde · 404.html | Pasa |
| Peso por página por debajo de 1,5 MB (sin comprimir) | Pasa |

### Esquema de Supabase

`tools/probar_sql.sh` instala `supabase/esquema.sql` dos veces seguidas en PostgreSQL 16 (con los roles `anon` y `authenticated`, un `auth.uid()` y `auth.jwt()` equivalentes a los de Supabase y, como en los proyectos nuevos, sin permisos automáticos sobre tablas; en `supabase/pruebas/simular_supabase.sql`) y corre las 43 pruebas de `supabase/pruebas/reglas.sql`. También se probó la actualización desde la versión anterior del esquema sin perder datos. Entre otras cosas comprueba que:

- `anon` no puede leer pendientes, insertar, actualizar ni borrar directamente, ni leer `limite_envios`, `visitas` ni `administradores`, ni llamar a la función interna de límites.
- Sin consentimiento no se comparte; un envío con `"estado": "aprobada"` queda en `pendiente`; solo se guardan los atributos y notas válidos; rol, café, familia o JSON inválidos se rechazan con un mensaje corto.
- No se puede sobrescribir un café ya enviado ni suplantar uno del panel.
- El séptimo envío desde la misma IP en 10 minutos se rechaza **aunque se cambie `X-Forwarded-For`**, y desde otra IP pasa.
- El administrador sin doble factor (aal1) no ve pendientes ni modera; un usuario con doble factor pero sin rol tampoco; el administrador con `aal2` ve todo, aprueba, borra y lee las visitas.
- `registrar_visita` ignora páginas que no son del sitio.

### Contra el proyecto real

`tools/sonda_supabase.mjs` (o **Actions → Sonda contra Supabase**) repite los ataques principales contra el proyecto real con la clave publicable: lecturas de pendientes, visitas y administradores; escritura, actualización y borrado directos; funciones de administración sin sesión; envíos sin consentimiento o con rol inventado; suplantación de un café del panel; y el límite de envíos cambiando `X-Forwarded-For` y `X-Real-IP` en cada intento. Deja como máximo 8 registros pendientes con el seudónimo «prueba-automatica», que se borran desde `admin.html → Mantenimiento`.

La primera corrida (1 de diciembre de 2026, contra la versión 1 del esquema que estaba instalada) pasó 16 de 25 pruebas y encontró tres problemas reales, corregidos en la versión 2:

1. **El público no podía leer lo aprobado (HTTP 401).** Los proyectos nuevos de Supabase ya no dan permisos automáticos sobre tablas nuevas, y la versión 1 no los concedía. La versión 2 concede solo `select` (RLS sigue decidiendo qué filas se ven), y el simulador local ya no da permisos por defecto, para que este error no vuelva a pasar desapercibido.
2. **El límite de envíos se podía saltar.** Cambiando `X-Forwarded-For` en cada envío, la sonda logró 8 envíos seguidos. La versión 2 toma la IP de `cf-connecting-ip`, y la función `cabeceras_presentes()` (que devuelve solo nombres de cabeceras, no valores) permite comprobar que esa cabecera llega.
3. **Se podía compartir sin consentimiento.** La versión 1 no lo pedía; la versión 2 rechaza cualquier envío sin `acepta: "si"`.

Lo que sí resistió: escritura, actualización y borrado directos, volverse administrador, funciones de administración sin sesión, roles inventados y la tabla de límites.

### En cada cambio (GitHub Actions)

- `npm audit --audit-level=high` y Dependabot semanal para npm y las acciones.
- gitleaks sobre todo el historial del repositorio. Además revisé a mano el historial con `git log -p` buscando `sb_secret_`, `service_role`, JWT, llaves privadas, tokens de GitHub y AWS y la contraseña de la base de datos: solo aparecen en la documentación y en las pruebas que verifican su ausencia.
- CodeQL (`security-extended`) en cada cambio y cada lunes.
- OWASP ZAP (baseline, pasivo) sobre el sitio publicado, con el informe como artefacto. Primera corrida: 0 fallas, 55 reglas aprobadas y 13 avisos. Doce son cabeceras HTTP que GitHub Pages no permite poner (X-Frame-Options, HSTS, X-Content-Type-Options, Permissions-Policy, COEP, caché, CORS) o avisos informativos (aplicación moderna, formulario de ingreso); `.zap/reglas.tsv` los documenta. El otro, «información sensible en la URL», era real: el formulario de ingreso tenía un campo `name="password"` sin `method="post"`, así que si se enviaba antes de cargar el JavaScript la contraseña podía quedar en la URL. CSP `form-action 'none'` ya lo bloqueaba en los navegadores, pero ahora todos los formularios con contraseña usan POST y una prueba lo verifica.

## Análisis estático

Corrí ESLint con `eslint-plugin-no-unsanitized` y `eslint-plugin-security` sobre el sitio, las pruebas y las herramientas (`npm run lint`): 0 errores. Quedan avisos de `detect-object-injection` por accesos como `obj[k]`; los revisé uno por uno y en todos la clave sale de una lista fija del código (familias, canales, atributos) o es un índice numérico. El aviso `detect-unsafe-regex` en `util.js` corresponde a la lista blanca de enlaces, que no tiene cuantificadores anidados, y `detect-non-literal-regexp` arma la expresión con un prefijo constante del propio código.

En el análisis también encontré que un usuario llamado `constructor` o `__proto__` podía apuntar al prototipo de `Object`. Lo corregí con objetos sin prototipo y una lista de nombres reservados, y agregué dos pruebas.

## Límites conocidos

Todavía queda trabajo por hacer antes de usar el sitio con datos reales de productores:

- **Las cuentas son locales.** Si el caficultor borra los datos del navegador o cambia de equipo, pierde la cuenta, salvo que haya descargado un respaldo. Las experiencias compartidas sí quedan en Supabase, pero sincronizar las cuentas completas requeriría mover la bóveda al servidor.
- **El conteo de visitas se puede inflar.** Cualquiera puede llamar a `registrar_visita`; es un indicador de uso, no una métrica auditada.
- **La moderación es manual.** El límite por IP frena el abuso simple, pero no un ataque desde muchas direcciones; la publicación depende siempre de la aprobación del administrador.
- **El servidor real se prueba con la sonda.** Las suites usan un Supabase simulado y el SQL se prueba en PostgreSQL 16; la comprobación contra el proyecto real depende de correr la sonda después de instalar el esquema.
- **La autorización de datos es un texto de prototipo académico.** Antes de abrir el sitio al público conviene que la revise alguien con formación jurídica.
- **Los tipos de cuenta son locales.** El servidor no sabe quién es experto: el rol de cada experiencia publicada lo declara quien la envía y lo valida el administrador al moderar.
- **El bloqueo por intentos vive en el navegador.** Quien tenga acceso a las herramientas del navegador puede borrarlo; la protección real contra ataques sin conexión es el costo de PBKDF2 y la longitud de la contraseña.
- **Los respaldos JSON y los CSV salen sin cifrar.** La página de cuenta lo advierte junto al botón de descarga.
- **GitHub Pages no permite cabeceras HTTP propias**, así que `frame-ancestors` y HSTS no se pueden declarar; la CSP va en una etiqueta `meta` y el encuadre se bloquea con JavaScript.
- **La recuperación depende del código.** Sin la contraseña ni el código de recuperación, la bóveda no se puede abrir; es una decisión de diseño. El código sirve solo en el navegador donde está la cuenta, y quien lo tenga puede entrar a ella en ese dispositivo.
- **El correo de recuperación del administrador** depende del servicio de correo de Supabase (pocos mensajes por hora en el plan gratuito) y de que la *Site URL* y las *Redirect URLs* del proyecto apunten a `admin.html`. Si falla, la contraseña se cambia desde el SQL Editor.

## Cómo repetir las pruebas

```bash
npm install
npx playwright install chromium
npm run serve &          # servidor en http://127.0.0.1:8765
npm test                 # e2e, seguridad, ciclo, fuzzing y calidad
npm run lint             # análisis estático
npm run test:sql         # reglas de Supabase en un PostgreSQL local
npm run sonda            # reglas contra el proyecto real
```
