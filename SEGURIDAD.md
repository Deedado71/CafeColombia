# Seguridad de CaféHuila

Este documento resume cómo protegí las cuentas de los caficultores, qué pruebas corrí y qué límites tiene todavía el prototipo.

## Modelo de amenazas

CaféHuila es un sitio estático (GitHub Pages). No hay servidor ni base de datos: cada cuenta vive cifrada en el navegador donde se creó. Por eso las amenazas que cubrí son las del lado del cliente:

1. Otra persona que usa el mismo computador o celular y abre las herramientas del navegador.
2. Texto malicioso guardado en un campo (nombre de finca, notas, código de lote, comentarios y marcas en Experiencias) que intente ejecutar código (XSS almacenado).
3. Un respaldo JSON manipulado que se importe en la cuenta.
4. Un archivo CSV exportado que se abra en Excel y ejecute fórmulas.
5. Adivinar contraseñas por fuerza bruta desde la pantalla de ingreso.
6. Averiguar qué usuarios existen en el dispositivo.
7. Scripts de terceros o recursos externos cargados en la página.

## Controles

| Control | Implementación |
|---|---|
| Contraseñas | Mínimo 10 caracteres, letras y números, sin el nombre de usuario y fuera de una lista de contraseñas comunes. Usuarios reservados (`__proto__`, `constructor`) rechazados. |
| Derivación de clave | PBKDF2-SHA-256 con 310 000 iteraciones y sal aleatoria de 16 bytes. La contraseña nunca se guarda. |
| Cifrado en reposo | AES-GCM-256 con IV aleatorio de 12 bytes. El identificador del usuario va como dato adicional autenticado, así que una bóveda copiada de otra cuenta no abre. |
| Sesión | La clave AES se guarda en IndexedDB como `CryptoKey` no extraíble. Vence tras 30 min sin actividad o 12 h en total. Salir la borra; las cuentas de demostración se eliminan al salir. |
| Fuerza bruta | Tras 5 fallos, espera de 30 s que se duplica en cada intento hasta 15 min. |
| Enumeración | El mismo mensaje para usuario inexistente o contraseña errónea; con usuario inexistente se deriva igual una clave PBKDF2 para que el tiempo no lo delate. |
| XSS | Todo el DOM se construye con `createElement` y `textContent`. No hay `innerHTML`, `eval` ni `new Function` en el código. Los enlaces solo aceptan `https://` o páginas internas. |
| CSP | `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; form-action 'none'; base-uri 'none'`. Sin scripts ni estilos en línea; las fuentes van en el repositorio. |
| Referer | `no-referrer` en todas las páginas. |
| Importación | Cada respaldo pasa por normalizadores con rangos (altitud 0 a 3500 m, temperatura de fermentación 0 a 60 °C, humedad 5 a 25 %, etc.), listas cerradas de opciones, textos recortados y claves tomadas solo de listas fijas. Máximo 5 MB, 200 fincas, 2000 lotes y 500 notas. |
| CSV | Las celdas que empiezan con `=`, `+`, `-`, `@`, tabulación o retorno de carro llevan un apóstrofo delante. |
| Encuadre | En github.io la página sale de cualquier marco que la contenga. |

## Pruebas dinámicas

`tests/seguridad.mjs` abre Chromium sin interfaz con Playwright y ataca el sitio como lo haría un usuario malicioso. Resultado de la última corrida: **35/35 pruebas pasan**.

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
| CSP | Las 14 páginas declaran CSP estricta y no tienen scripts ni manejadores en línea | Pasa |
| CSP | Bloquea un script en línea inyectado | Pasa |
| CSP | Bloquea scripts de otros dominios y estilos en línea | Pasa |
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
| General | Sin errores de JavaScript ni diálogos durante las pruebas | Pasa |

Las cargas de XSS que usé fueron `<img src=x onerror=…>`, `"><svg onload=…>`, `<script>…</script>`, `javascript:…` y una plantilla `{{constructor.constructor(…)()}}`, escritas en el nombre del caficultor, la finca, la vereda, las notas, el código del lote, la cata y la rueda, y revisadas en siete páginas.

## Análisis estático

Corrí ESLint con `eslint-plugin-no-unsanitized` y `eslint-plugin-security` (`npx eslint js`): 0 errores. Quedan avisos de `detect-object-injection` por accesos como `obj[k]`; los revisé uno por uno y en todos la clave sale de una lista fija del código (familias, canales, atributos) o es un índice numérico. El aviso `detect-unsafe-regex` en `util.js` corresponde a la lista blanca de enlaces, que no tiene cuantificadores anidados, y `detect-non-literal-regexp` arma la expresión con un prefijo constante del propio código.

En el análisis también encontré que un usuario llamado `constructor` o `__proto__` podía apuntar al prototipo de `Object`. Lo corregí con objetos sin prototipo y una lista de nombres reservados, y agregué dos pruebas.

## Límites conocidos

Todavía queda trabajo por hacer antes de usar el sitio con datos reales de productores:

- **Las cuentas son locales.** Si el caficultor borra los datos del navegador o cambia de equipo, pierde la cuenta, salvo que haya descargado un respaldo. Para sincronizar entre dispositivos hace falta un servidor (por ejemplo Supabase o Firebase con reglas por usuario).
- **El bloqueo por intentos vive en el navegador.** Quien tenga acceso a las herramientas del navegador puede borrarlo; la protección real contra ataques sin conexión es el costo de PBKDF2 y la longitud de la contraseña.
- **Los respaldos JSON y los CSV salen sin cifrar.** La página de cuenta lo advierte junto al botón de descarga.
- **GitHub Pages no permite cabeceras HTTP propias**, así que `frame-ancestors` y HSTS no se pueden declarar; la CSP va en una etiqueta `meta` y el encuadre se bloquea con JavaScript.
- **No hay recuperación de contraseña.** Sin la contraseña la bóveda no se puede abrir; es una decisión de diseño, no un error.

## Cómo repetir las pruebas

```bash
npm install
npx playwright install chromium
npm run serve &          # servidor en http://127.0.0.1:8765
npm test                 # pruebas funcionales y de seguridad
npx eslint js            # análisis estático
```
