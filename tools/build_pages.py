"""Genera las páginas HTML de Voz de Origen con la misma cabecera de seguridad.

Uso: python3 tools/build_pages.py [--sin-csp]
--sin-csp genera una copia para la vista previa en claude.ai, que ya aplica su propia política.
"""
import pathlib
import sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
SIN_CSP = '--sin-csp' in sys.argv
SALIDA = RAIZ / 'dist-preview' if SIN_CSP else RAIZ

CSP = ("default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; "
       "connect-src 'self' https://risofzqdgtksjctjemfb.supabase.co; manifest-src 'self'; form-action 'none'; base-uri 'none'; upgrade-insecure-requests; "
       "require-trusted-types-for 'script'; trusted-types 'none'")

HEAD = """<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
{csp}<meta name="referrer" content="no-referrer">
<meta name="description" content="Voz de Origen: el café del Huila contado por quien lo cultiva, lo cata y lo toma. Seguimiento de fincas y lotes, catas de expertos, experiencias de consumidores y la rueda de sabores de Pitalito.">
<meta name="theme-color" content="#14402A">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Voz de Origen">
<meta property="og:title" content="{titulo} · Voz de Origen">
<meta property="og:description" content="El café del Huila contado por quien lo cultiva, lo cata y lo toma.">
<meta property="og:locale" content="es_CO">
<title>{titulo} · Voz de Origen</title>
<link rel="icon" href="img/icono.svg" type="image/svg+xml">
<link rel="stylesheet" href="css/app.css">
</head>
<body>
"""
FOOT = """<script type="module" src="js/pages/{script}.js"></script>
</body>
</html>
"""

RAMA = """<svg viewBox="0 0 520 420" role="img" aria-label="Rama de café con hojas y cerezas maduras">
  <defs>
    <radialGradient id="cer" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#FF7A86"/><stop offset=".55" stop-color="#C0283E"/><stop offset="1" stop-color="#7A1424"/></radialGradient>
    <radialGradient id="cerv" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#F7C86B"/><stop offset="1" stop-color="#B7791F"/></radialGradient>
    <linearGradient id="hoja" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5DB37E"/><stop offset="1" stop-color="#14402A"/></linearGradient>
    <g id="h"><path d="M0 0 C40 -36 110 -30 150 0 C110 30 40 36 0 0 Z" fill="url(#hoja)"/><path d="M4 0 H146" stroke="#0E2E1E" stroke-width="2" opacity=".5"/></g>
    <g id="c"><circle r="22" fill="url(#cer)"/><circle cx="-7" cy="-8" r="6" fill="#fff" opacity=".35"/><path d="M-4 -20 l4 -6 l4 6" stroke="#5A2A10" stroke-width="2" fill="none"/></g>
    <g id="cv"><circle r="20" fill="url(#cerv)"/><circle cx="-6" cy="-7" r="5" fill="#fff" opacity=".35"/></g>
  </defs>
  <path d="M20 330 C150 260 300 230 500 120" stroke="#4A2E20" stroke-width="12" fill="none" stroke-linecap="round"/>
  <use href="#h" transform="translate(120 286) rotate(-150)"/>
  <use href="#h" transform="translate(140 280) rotate(40)"/>
  <use href="#h" transform="translate(300 232) rotate(-120)"/>
  <use href="#h" transform="translate(320 226) rotate(60)"/>
  <use href="#h" transform="translate(440 160) rotate(-100)"/>
  <use href="#h" transform="translate(455 150) rotate(20)"/>
  <use href="#c" transform="translate(190 290)"/><use href="#c" transform="translate(225 300)"/><use href="#c" transform="translate(205 330)"/>
  <use href="#cv" transform="translate(240 268)"/>
  <use href="#c" transform="translate(370 228)"/><use href="#c" transform="translate(395 250)"/><use href="#cv" transform="translate(360 262)"/>
  <use href="#c" transform="translate(80 336)"/>
</svg>"""

PAGINAS = {
    'index': ('Inicio', 'inicio', f"""
<section class="hero">
  <div class="hero-in">
    <div>
      <p class="antetitulo">Universidad de los Andes · 2026</p>
      <h1>El café del Huila, contado por quien lo cultiva, lo cata y lo toma</h1>
      <p>El caficultor sigue su finca de la cosecha a la taza y publica su café; los expertos lo catan con la hoja del panel de Pitalito; los consumidores cuentan si les gustó y si lo comprarían. Todo vuelve al caficultor para mejorar su próximo lote.</p>
      <div class="row">
        <a class="btn" href="cuenta.html#crear">Crear mi cuenta</a>
        <a class="btn ghost" href="taza.html">¿A qué sabrá mi café?</a>
        <button class="btn ghost" type="button" id="btn-demo">Probar con datos de Pitalito</button>
      </div>
      <p id="demo-msg" class="muted"></p>
    </div>
    {RAMA}
  </div>
</section>
<main>
  <h2>Una cuenta para cada parte del ciclo</h2>
  <div class="features">
    <a class="card cafe-card" href="cuenta.html#crear"><h3>Caficultor o productor</h3><p>Fincas, lotes y etapas del beneficio, perfil probable de su café y lo que expertos y consumidores dicen de él.</p></a>
    <a class="card cafe-card" href="cuenta.html#crear"><h3>Experto</h3><p>Catadores, baristas y tostadores catan con los 9 atributos y las 31 notas del panel y ven su calibración frente a él.</p></a>
    <a class="card cafe-card" href="cuenta.html#crear"><h3>Consumidor</h3><p>Cuente qué cafés le gustan y qué recuerdo le traen, y descubra otros parecidos.</p></a>
    <a class="card cafe-card" href="taza.html"><h3>Amante del café</h3><p>Sin cuenta: escriba lo que dice su bolsa y vea a qué sabrá, si le va a gustar, cómo servirlo y dónde queda frente a otros orígenes del mundo.</p></a>
  </div>
  <h2>Qué hace por su finca</h2>
  <div class="features">
    <div class="card"><h3>Cifrado en su dispositivo</h3><p>Cada cuenta tiene su propio espacio, protegido con contraseña y cifrado en el dispositivo. Solo sale lo que usted decide compartir, y se publica después de una revisión.</p></div>
    <div class="card"><h3>Seguimiento por etapas</h3><p>Cosecha, fermentación, secado, tueste, cata y medición instrumental. Cada lote muestra qué falta y qué alertas tiene.</p></div>
    <div class="card"><h3>Perfil sensorial probable</h3><p>Ocho familias de aroma estimadas desde la finca y el proceso, o desde la lengua electrónica y la absorbancia a 420 nm.</p></div>
    <div class="card"><h3>Crecimiento en el tiempo</h3><p>La línea de cada cosecha muestra si el gusto de su café sube, y qué decisiones de proceso lo acompañaron.</p></div>
    <div class="card"><h3>Rueda de Pitalito</h3><p>Las familias del panel, la capa autóctona (panela, tinto, greca) y las notas y recuerdos que usted agrega.</p></div>
    <div class="card"><h3>Basado en evidencia</h3><p>Un metaanálisis de 23 estudios muestra qué tan bien los instrumentos leen a un panel, sentido por sentido.</p></div>
  </div>
</main>
"""),
    'cuenta': ('Ingresar', 'cuenta', """
<main>
  <section class="card stack hidden" id="caja-codigo" aria-live="polite"></section>
  <div class="grid-2" id="cuenta-principal">
    <div class="card">
      <div class="tabs" role="tablist">
        <button type="button" role="tab" id="tab-ingresar" aria-selected="true" aria-controls="form-ingresar">Ingresar</button>
        <button type="button" role="tab" id="tab-crear" aria-selected="false" aria-controls="form-crear">Crear cuenta</button>
      </div>
      <div id="estado"></div>
      <form id="form-ingresar" class="stack" method="post" autocomplete="on" novalidate>
        <div class="field"><label for="in-usuario">Usuario</label><input id="in-usuario" name="username" autocomplete="username" required maxlength="32"></div>
        <div class="field"><label for="in-clave">Contraseña</label><input id="in-clave" name="password" type="password" autocomplete="current-password" required maxlength="128"></div>
        <div class="row"><button class="btn" type="submit">Ingresar</button><a class="btn ghost" href="#recuperar" id="lnk-recuperar">¿Olvidó su contraseña o su usuario?</a></div>
      </form>
      <form id="form-recuperar" class="stack hidden" method="post" autocomplete="off" novalidate>
        <h2>Recuperar la cuenta</h2>
        <p class="muted">Use el código de recuperación que se le entregó al crear la cuenta. Si no recuerda el usuario, déjelo en blanco: se busca la cuenta de este dispositivo a la que pertenece el código.</p>
        <div class="field"><label for="rc-usuario">Usuario (opcional)</label><input id="rc-usuario" name="username" autocomplete="username" maxlength="32"></div>
        <div class="field"><label for="rc-codigo">Código de recuperación</label><input id="rc-codigo" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="40" placeholder="XXXXX-XXXXX-XXXXX-XXXXX"></div>
        <div class="field"><label for="rc-clave">Contraseña nueva</label><input id="rc-clave" type="password" autocomplete="new-password" maxlength="128"><small id="rc-reglas" class="muted">Al menos 10 caracteres, con letras y números.</small></div>
        <div class="field"><label for="rc-clave2">Repita la contraseña nueva</label><input id="rc-clave2" type="password" autocomplete="new-password" maxlength="128"></div>
        <div class="row"><button class="btn" type="submit">Poner contraseña nueva</button><a class="btn ghost" href="#ingresar">Volver</a></div>
      </form>
      <form id="form-crear" class="stack hidden" method="post" autocomplete="on" novalidate>
        <fieldset class="tipos"><legend>¿Cómo va a usar Voz de Origen?</legend><div id="cr-tipos" class="opciones-tipo"></div></fieldset>
        <div class="field"><label for="cr-nombre" id="cr-nombre-label">Nombre del caficultor o de la finca</label><input id="cr-nombre" autocomplete="name" maxlength="80" required></div>
        <div class="form-grid">
          <div class="field"><label for="cr-municipio">Municipio</label><input id="cr-municipio" value="Pitalito" maxlength="60"></div>
          <div class="field"><label for="cr-depto">Departamento</label><input id="cr-depto" value="Huila" maxlength="60"></div>
        </div>
        <div class="field"><label for="cr-usuario">Usuario</label><input id="cr-usuario" name="username" autocomplete="username" required maxlength="32" pattern="[a-z0-9._-]{3,32}"><small class="muted">3 a 32 caracteres: minúsculas, números, punto, guion o guion bajo.</small></div>
        <div class="field"><label for="cr-clave">Contraseña</label><input id="cr-clave" type="password" autocomplete="new-password" required maxlength="128"><small id="cr-reglas" class="muted">Al menos 10 caracteres, con letras y números.</small></div>
        <div class="field"><label for="cr-clave2">Repita la contraseña</label><input id="cr-clave2" type="password" autocomplete="new-password" required maxlength="128"></div>
        <button class="btn" type="submit">Crear cuenta</button>
      </form>
    </div>
    <div class="card">
      <h2>Su cuenta, en su dispositivo</h2>
      <p>Voz de Origen no envía sus datos a ningún servidor. Su contraseña se transforma con PBKDF2 (310 000 iteraciones) en una clave que cifra sus fincas y lotes con AES-GCM de 256 bits.</p>
      <p>Al crear la cuenta recibe un <b>código de recuperación</b> de 20 letras y números. Si olvida la contraseña o el usuario, con ese código pone una contraseña nueva sin perder sus datos. Sin el código, nadie puede abrirlos, ni siquiera Voz de Origen: guárdelo impreso o en un lugar seguro, y descargue un respaldo desde «Cuenta» de vez en cuando.</p>
      <p class="muted">La sesión se cierra sola tras 30 minutos sin actividad.</p>
    </div>
  </div>
</main>
"""),
    'panel': ('Mi panel', 'panel', """
<main>
  <div class="row spread"><h1 id="saludo">Mi panel</h1><div class="row" id="acciones-caficultor"><a class="btn" href="lote.html#nuevo">Nuevo lote</a><a class="btn ghost" href="fincas.html">Fincas</a></div></div>
  <div id="estado"></div>
  <div id="panel-caficultor" class="stack hidden">
  <div id="vacio" class="card hidden">
    <h2>Empiece por su finca</h2>
    <p>Registre su finca y su primer lote para ver el seguimiento. También puede cargar los seis cafés de Pitalito del estudio para explorar.</p>
    <div class="row"><a class="btn" href="fincas.html">Registrar finca</a><button class="btn ghost" type="button" id="btn-ejemplo">Cargar datos de ejemplo</button></div>
  </div>
  <div class="kpis" id="kpis"></div>
  <div class="grid-2">
    <div class="card"><h2>Crecimiento por cosecha</h2><p class="muted">Gusto global del panel (verde) e índice estimado por el modelo (café), por fecha de cosecha.</p><div class="fig" id="fig-crec"></div></div>
    <div class="card"><h2>Alertas del proceso</h2><div id="alertas"></div></div>
  </div>
  <div class="card"><h2>Lotes y etapas</h2><div class="scroll"><table class="stack" id="tabla-lotes"><thead><tr><th>Lote</th><th>Finca</th><th>Cosecha</th><th>Etapas</th><th>Perfil dominante</th><th class="num">Gusto</th></tr></thead><tbody></tbody></table></div></div>
  <div class="card">
    <div class="row spread"><h2>Lo que dicen de sus cafés</h2><a class="btn ghost" href="experiencias.html#todos">Mis cafés en Experiencias</a></div>
    <p class="muted">Catas de expertos y experiencias de consumidores publicadas en Voz de Origen sobre los cafés que usted registró. Así se cierra el ciclo: lo que dicen orienta el próximo lote.</p>
    <div id="retro"></div>
  </div>
  </div>

  <div id="panel-experto" class="stack hidden">
    <div class="kpis" id="ex-kpis"></div>
    <div class="grid-2">
      <div class="card"><h2>Su calibración frente al panel</h2><p class="muted">Diferencia media entre sus puntajes y los del panel RATA de Pitalito en los cafés del estudio que ha catado. Cerca de cero: califica como el panel.</p><div class="bars" id="ex-calibracion"></div></div>
      <div class="card"><h2>Las notas que más marca</h2><ul class="rueda-leyenda" id="ex-notas"></ul></div>
    </div>
    <div class="card">
      <div class="row spread"><h2>Mis catas</h2><a class="btn" href="experiencias.html#todos">Catar un café</a></div>
      <div class="scroll"><table class="stack" id="ex-tabla"><thead><tr><th>Fecha</th><th>Café</th><th class="num">Gusto</th><th class="num">Acidez</th><th class="num">Dulzor</th><th class="num">Amargor</th><th>Notas</th><th>Estado</th></tr></thead><tbody></tbody></table></div>
    </div>
  </div>

  <div id="panel-consumidor" class="stack hidden">
    <div class="kpis" id="co-kpis"></div>
    <div class="grid-2">
      <div class="card"><h2>Cafés que le podrían gustar</h2><p class="muted">Según las palabras y notas de los cafés que usted calificó con 7 o más, comparadas con lo que el panel y otras personas marcaron en cada café.</p><div class="stack" id="co-recomendados"></div></div>
      <div class="card"><h2>Su rueda de gustos</h2><ul class="rueda-leyenda" id="co-gustos"></ul><p class="muted small">Las palabras, análogos y familias que más se repiten en sus experiencias.</p></div>
    </div>
    <div class="card">
      <div class="row spread"><h2>Mis cafés</h2><a class="btn" href="experiencias.html#todos">Contar otra experiencia</a></div>
      <div class="scroll"><table class="stack" id="co-tabla"><thead><tr><th>Fecha</th><th>Café</th><th class="num">Gusto</th><th>¿Lo compraría?</th><th>Palabra</th><th>Estado</th></tr></thead><tbody></tbody></table></div>
    </div>
  </div>
</main>
"""),
    'fincas': ('Fincas', 'fincas', """
<main>
  <h1>Fincas</h1>
  <div class="grid-2">
    <form class="card stack" id="form-finca" novalidate>
      <h2 id="form-titulo">Nueva finca</h2>
      <div id="estado"></div>
      <div class="field"><label for="f-nombre">Nombre de la finca</label><input id="f-nombre" maxlength="80" required></div>
      <div class="form-grid">
        <div class="field"><label for="f-vereda">Vereda</label><input id="f-vereda" maxlength="80"></div>
        <div class="field"><label for="f-municipio">Municipio</label><input id="f-municipio" maxlength="60"></div>
        <div class="field"><label for="f-altitud">Altitud (m s. n. m.)</label><input id="f-altitud" type="number" min="0" max="3500" step="1" inputmode="numeric"></div>
        <div class="field"><label for="f-area">Área en café (ha)</label><input id="f-area" type="number" min="0" max="1000" step="0.1" inputmode="decimal"></div>
        <div class="field"><label for="f-sombra">Sombra (%)</label><input id="f-sombra" type="number" min="0" max="100" step="1" inputmode="numeric"></div>
        <div class="field"><label for="f-exposicion">Exposición de la ladera</label><select id="f-exposicion"></select></div>
        <div class="field"><label for="f-suelo">Suelo</label><select id="f-suelo"></select></div>
        <div class="field"><label for="f-arbolSombra">Árbol de sombra</label><select id="f-arbolSombra"></select></div>
        <div class="field"><label for="f-cobertura">Cobertura entre calles</label><select id="f-cobertura"></select></div>
        <div class="field"><label for="f-sueloFecha">Último análisis de suelo</label><input id="f-sueloFecha" type="date"></div>
        <div class="field"><label for="f-sueloPh">pH del suelo</label><input id="f-sueloPh" type="number" min="3" max="9" step="0.1" inputmode="decimal"></div>
        <div class="field"><label for="f-sueloMO">Materia orgánica (%)</label><input id="f-sueloMO" type="number" min="0" max="60" step="0.1" inputmode="decimal"></div>
      </div>
      <div class="field"><label for="f-notas">Notas</label><textarea id="f-notas" maxlength="500"></textarea></div>
      <div class="row"><button class="btn" type="submit">Guardar finca</button><button class="btn ghost hidden" type="button" id="btn-cancelar">Cancelar edición</button></div>
    </form>
    <div class="card"><h2>Mis fincas</h2><div id="lista-fincas"></div></div>
  </div>
</main>
"""),
    'lotes': ('Lotes', 'lotes', """
<main>
  <div class="row spread"><h1>Lotes</h1><div class="row"><a class="btn" href="lote.html#nuevo">Nuevo lote</a><button class="btn ghost" type="button" id="btn-csv">Exportar CSV</button></div></div>
  <div class="card">
    <div class="row"><label for="filtro-finca">Finca</label><select id="filtro-finca"></select></div>
    <div class="scroll"><table class="stack" id="tabla"><thead><tr><th>Lote</th><th>Variedad</th><th>Proceso</th><th>Cosecha</th><th>Etapas</th><th class="num">Gusto</th><th class="num">Índice</th><th>Alertas</th></tr></thead><tbody></tbody></table></div>
  </div>
</main>
"""),
    'lote': ('Lote', 'lote', """
<main>
  <div class="row spread"><h1 id="titulo">Lote</h1><a class="btn ghost" href="lotes.html">Volver a lotes</a></div>
  <div id="estado"></div>
  <div class="grid-2">
    <form id="form-lote" novalidate>
      <fieldset><legend>Identificación y cosecha</legend><div class="form-grid" id="g-id"></div></fieldset>
      <fieldset><legend>Fermentación</legend><div class="form-grid" id="g-fer"></div></fieldset>
      <fieldset><legend>Secado</legend><div class="form-grid" id="g-sec"></div></fieldset>
      <fieldset><legend>Tueste</legend><div class="form-grid" id="g-tue"></div></fieldset>
      <fieldset><legend>Cata (escala de 1 a 9)</legend><div class="form-grid" id="g-cata"></div>
        <details><summary>Intensidad de las ocho familias (opcional, de la rueda del panel)</summary><div class="form-grid" id="g-fam"></div></details></fieldset>
      <fieldset><legend>Medición instrumental (opcional)</legend><p class="muted">Ocho canales de la lengua electrónica TS-5000Z en mV y absorbancia de la bebida a 420 nm (dilución 1:10).</p><div class="form-grid" id="g-ins"></div></fieldset>
      <fieldset><legend>Notas</legend><label class="sr-only" for="l-notas">Notas del lote</label><textarea id="l-notas" maxlength="800"></textarea></fieldset>
      <div class="row"><button class="btn" type="submit">Guardar lote</button><button class="btn danger hidden" type="button" id="btn-borrar">Borrar lote</button></div>
    </form>
    <aside class="stack">
      <div class="card"><h2>Perfil probable</h2><p id="modo" class="muted"></p><div id="barras"></div><p id="dominante"></p><p id="indice" class="muted"></p></div>
      <div class="card"><h2>Etapas</h2><ol class="steps" id="etapas"></ol><div id="alertas"></div></div>
    </aside>
  </div>
</main>
"""),
    'prediccion': ('Predicción', 'prediccion', """
<main>
  <h1>Predicción y escenarios</h1>
  <p>Simule el perfil de un café antes de procesarlo. El modelo recorre todas las combinaciones de proceso y tueste para su variedad y altitud y ordena las que más suben el índice de gusto. Es una exploración: el modelo se ajustó con seis cafés.</p>
  <div class="grid-2">
    <form class="card stack" id="form-pred" novalidate>
      <div class="form-grid" id="g-pred"></div>
      <details><summary>Usar la lengua electrónica (modo instrumental)</summary><div class="form-grid" id="g-ins"></div></details>
      <div id="estado"></div>
    </form>
    <div class="card"><h2>Perfil probable</h2><p id="modo" class="muted"></p><div id="barras"></div><p id="dominante"></p><p id="indice"></p></div>
  </div>
  <div class="card"><h2>Mejores combinaciones de proceso y tueste</h2><p class="muted">Optimización por enumeración sobre el estimador de finca. Índice orientativo de 1 a 10, no validado.</p>
    <div class="scroll"><table class="stack" id="tabla-esc"><thead><tr><th>#</th><th>Proceso</th><th>Tueste</th><th>Familia dominante</th><th class="num">Índice</th><th class="num">Equivalente SCA</th></tr></thead><tbody></tbody></table></div></div>
</main>
"""),
    'rueda': ('Rueda', 'rueda', """
<main>
  <h1>Rueda de aromas de Pitalito</h1>
  <div class="card">
    <div class="row spread"><h2>Rueda participativa</h2><div class="row"><label for="sel-rueda">Ver</label><select id="sel-rueda"></select></div></div>
    <div class="grid-2 rueda-caja">
      <svg class="rueda-completa" id="rueda-part" role="img" aria-label="Rueda de Pitalito por categorías, familias y descriptores"></svg>
      <div><h3>Lo que más marcó el panel</h3><ul class="rueda-leyenda" id="top-part"></ul><p class="muted small">La rueda general reúne los seis cafés del panel; la de cada café usa sus 41 hojas de cata. Las experiencias que usted registra en <a href="experiencias.html">Experiencias</a> la hacen crecer: un punto (•) marca un descriptor con registros suyos y los segmentos punteados son descriptores nuevos.</p></div>
    </div>
  </div>
  <h2 class="mt">Perfil de mis lotes</h2>
  <div class="grid-2">
    <div class="card">
      <div class="row"><label for="sel-lote">Lote</label><select id="sel-lote"></select></div>
      <svg class="wheel" id="rueda" role="img" aria-label="Rueda de aromas: ocho familias, capa autóctona y notas propias"></svg>
      <p class="muted">Anillo interior: intensidad de las ocho familias del lote. Puntos llenos: capa autóctona registrada por el panel. Puntos vacíos: sus notas.</p>
    </div>
    <div class="stack">
      <form class="card stack" id="form-nota" novalidate>
        <h2>Agregar una nota</h2>
        <div id="estado"></div>
        <div class="form-grid">
          <div class="field"><label for="n-nombre">Aroma o sabor</label><input id="n-nombre" maxlength="50" required placeholder="Panela quemada"></div>
          <div class="field"><label for="n-familia">Familia</label><select id="n-familia"></select></div>
          <div class="field"><label for="n-ref">Referencia o ancla</label><input id="n-ref" maxlength="80" placeholder="Canela en infusión 1 g/100 mL"></div>
          <div class="field"><label for="n-lugar">Dónde lo probó</label><input id="n-lugar" maxlength="80"></div>
        </div>
        <div class="field"><label for="n-recuerdo">Recuerdo que evoca</label><input id="n-recuerdo" maxlength="160" placeholder="La cocina de la abuela"></div>
        <div class="row"><button class="btn" type="submit">Agregar a la rueda</button><button class="btn ghost" type="button" id="btn-csv">Exportar notas (CSV)</button></div>
      </form>
      <div class="card"><h2>Mis notas</h2><div id="lista-notas"></div></div>
    </div>
  </div>
</main>
"""),
    'recomendaciones': ('Guía por etapa', 'recomendaciones', """
<main>
  <h1>Guía por etapa</h1>
  <div class="grid-2">
    <div class="card"><h2>Para sus lotes</h2><div id="personales"></div></div>
    <div class="card"><h2>Guía por etapa</h2><div id="guia"></div><p class="muted">Reglas resumidas de la literatura revisada en el proyecto. Consulte la página Acerca para las referencias.</p></div>
  </div>
  <div class="card mt" id="suelo">
    <div class="row spread"><h2>Proyección: el suelo como primer eslabón de la taza</h2><span class="tag prop">Proyección, sin validar en Pitalito</span></div>
    <p>Si la materia prima determina el perfil, la nutrición del cafeto es el primer eslabón que se puede medir. Esta ruta reúne bacterias fijadoras de nitrógeno, árboles de sombra y coberturas leguminosas. Complementa la fertilización según el análisis de suelo; no la reemplaza.</p>
    <ol class="ruta">
      <li><b>Análisis de suelo primero.</b> En un Andisol de Costa Rica el rendimiento respondió a la textura y al fósforo del suelo, no a la estrategia de fertilización nitrogenada (Giraldo-Sanclemente 2025). Sin análisis, cualquier receta es a ciegas: pídalo cada año y registre la fecha, el pH y la materia orgánica en su finca.</li>
      <li><b>Bacterias fijadoras de nitrógeno.</b> El café ya hospeda fijadoras naturales, como <i>Gluconacetobacter diazotrophicus</i> (Jiménez-Salgado 1997): inocular refuerza una asociación que existe. En vivero, <i>Azospirillum</i> con micorriza (<i>Glomus</i>) y <i>Azotobacter</i> dio las mejores plántulas (Adriano Anaya 2011). En campo, <i>Azospirillum brasilense</i> a 6 L/ha junto con la fertilización según análisis llegó a 1.118,75 kg/ha de café oro, 4,29 veces el testigo (Santana-Aragone 2017). Las cepas nativas de la rizosfera del café pueden fijar nitrógeno, producir auxinas y solubilizar fosfato (Alcarraz Curi 2019).</li>
      <li><b>Árbol de sombra fijador.</b> El cámbulo o chachafruto (<i>Erythrina</i>) nodula con <i>Bradyrhizobium</i> y sus hojas tienen de 4,1 a 4,9 % de nitrógeno: cada poda es abono verde (Farfán-Valencia 2016, Cenicafé). La poda y la descomposición de sus residuos son la vía principal por la que el nitrógeno fijado llega al cafeto (Van den Meersche 2019). La sombra también cambia la vida del suelo: el café asociado con árboles de sombra tuvo más diversidad de bacterias que el monocultivo a pleno sol (Chávez Tinoco 2026), y los sistemas agroforestales mostraron temperaturas más moderadas, más humedad en el suelo y mejor actividad microbiana (Colombo 2023, preprint). En 45 parcelas de Etiopía, la diversidad de bacterias cultivables del suelo subió con la sombra: índice de Shannon de 2,55 a pleno sol, 2,67 con 40–55 % de cobertura y 2,95 con 65–85 % (Mengesha 2026). ¿Cuánta sombra? En Chiapas, la sombra favoreció el rendimiento entre 23 y 38 % de cobertura, lo mantuvo hasta 48 % y por encima de 50 % la producción puede bajar (Soto-Pinto 2000). En zonas bajas y secas de Centroamérica, 35 a 65 % de sombra ayudó a que el cafeto conservara las hojas en verano, y el punto óptimo cambia con el clima, la altitud y el suelo (Staver 2001). Registre el porcentaje de sombra de cada finca para ubicar el suyo.</li>
      <li><b>Cobertura leguminosa entre calles.</b> <i>Mucuna pruriens</i> con <i>Millettia dura</i> bajo café subió el rendimiento del cuarto ciclo en 54 % y el beneficio bruto en 86 % frente al control (Tibasiima 2023).</li>
      <li><b>Verificación en la taza.</b> En la Amazonía peruana, los sistemas mixto y con <i>Erythrina edulis</i> alcanzaron 82,86 y 82,64 puntos, los más altos de los evaluados (Oliva 2024), y la sombra alarga la maduración del fruto, con más acidez y menos amargor (Vaast 2005). Todavía no hay un estudio que una la inoculación con el perfil de la taza: registre un lote piloto con y sin inoculación, y con y sin sombra, y compare su rueda, su cata y sus experiencias.</li>
    </ol>
  </div>
</main>
"""),
    'experiencias': ('Experiencias', 'experiencias', """
<main>
  <h1>Experiencias: el café contado por quien lo cultiva, lo cata y lo toma</h1>
  <p class="lead">Un café no es solo un conjunto de sabores. Aquí cada café y cada marca reúne lo que dijeron quienes lo probaron: la palabra que les vino, el recuerdo que les trajo, si les gustó y si lo comprarían. Las primeras voces son las del panel RATA de Pitalito; caficultores, expertos y consumidores pueden sumar las suyas.</p>
  <ol class="ciclo" aria-label="El ciclo de Voz de Origen">
    <li><b>El caficultor</b> registra su café y lo publica.</li>
    <li><b>Los expertos</b> lo catan con la hoja del panel.</li>
    <li><b>Los consumidores</b> cuentan si les gustó y si lo comprarían.</li>
    <li><b>El caficultor</b> recibe todo en su panel y mejora su próximo lote.</li>
  </ol>
  <div id="estado"></div>

  <section id="vista-catalogo" class="stack">
    <div class="kpis" id="kpis"></div>
    <div class="card"><h2>Cafés y marcas</h2><div class="features" id="cafes"></div></div>
    <div class="card">
      <h2>Rueda general de Pitalito</h2>
      <div class="grid-2 rueda-caja">
        <svg class="rueda-completa" id="rueda-general" role="img" aria-label="Rueda general: cuatro categorías, ocho familias y sus descriptores, con la intensidad de lo que marcó el panel en los seis cafés"></svg>
        <div><h3>Lo que más marcó el panel</h3><ul class="rueda-leyenda" id="top-general"></ul><p class="muted small" id="nota-general"></p></div>
      </div>
    </div>
    <div class="card hidden" id="caja-ingresar"><h2>Cuente su experiencia</h2><p>Abra cualquier café y deje su palabra, su recuerdo y si lo compraría: llega a Voz de Origen y se publica cuando el administrador la revisa. Con una cuenta, sea caficultor, experto o consumidor, también puede catarlo con la hoja del panel, escribir lo que sintió en nariz, lengua y boca, y señalar defectos. Para registrar sus propios cafés y marcas, y guardar sus registros cifrados en este dispositivo, <a href="cuenta.html#crear">cree una cuenta</a> o <a href="cuenta.html#ingresar">ingrese</a>.</p></div>
    <form class="card stack hidden" id="form-cafe" novalidate>
      <h2 id="form-cafe-titulo">Agregar un café o una marca</h2>
      <div class="form-grid">
        <div class="field"><label for="c-nombre">Nombre del café</label><input id="c-nombre" maxlength="80" required></div>
        <div class="field"><label for="c-marca">Marca</label><input id="c-marca" maxlength="60"></div>
        <div class="field"><label for="c-origen">Origen (finca, vereda, municipio)</label><input id="c-origen" maxlength="80"></div>
        <div class="field"><label for="c-variedad">Variedad</label><input id="c-variedad" maxlength="40"></div>
        <div class="field"><label for="c-proceso">Proceso</label><input id="c-proceso" maxlength="40"></div>
        <div class="field"><label for="c-tostador">Tostador</label><input id="c-tostador" maxlength="60"></div>
        <div class="field"><label for="c-lote">Uno de mis lotes (opcional)</label><select id="c-lote"></select></div>
      </div>
      <div class="row"><button class="btn" type="submit">Agregar café</button></div>
    </form>
  </section>

  <section id="vista-cafe" class="stack hidden">
    <p><a href="experiencias.html#todos">← Todos los cafés</a></p>
    <h2 id="cafe-nombre" class="titulo-cafe"></h2>
    <p class="muted" id="cafe-meta"></p>
    <div class="kpis" id="cafe-kpis"></div>
    <div class="grid-2">
      <div class="card"><h3>Palabras más repetidas</h3><div class="chips" id="cafe-palabras"></div></div>
      <div class="card"><h3>Gusto por voz</h3><div class="bars" id="cafe-voces-gusto"></div></div>
    </div>
    <div class="card">
      <h3 id="rueda-cafe-titulo">Rueda de este café</h3>
      <div class="grid-2 rueda-caja">
        <svg class="rueda-completa" id="rueda-cafe" role="img" aria-label="Rueda de este café: intensidad de cada descriptor según el panel y los registros"></svg>
        <div><h3>Lo que más marcó el panel</h3><ul class="rueda-leyenda" id="top-cafe"></ul><p class="muted small" id="nota-cafe"></p></div>
      </div>
    </div>
    <div class="card hidden" id="caja-publicar">
      <h3>Publicar este café en Voz de Origen</h3>
      <p class="muted" id="publicar-estado"></p>
      <div class="stack" id="publicar-form">
        <label class="check"><input type="checkbox" id="p-acepta"> Acepto que Voz de Origen guarde y publique lo que escribí, según la <a href="privacidad.html">política de tratamiento de datos</a> (Ley 1581 de 2012).</label>
        <div class="row"><button class="btn" type="button" id="btn-publicar">Enviar para publicar</button></div>
      </div>
    </div>
    <div class="card">
      <h3>Catas por grupo frente al panel</h3>
      <p class="muted small">Cada grupo tiene su propia media: las catas de consumidores y productores no cambian la de los expertos, y así se ve en qué coinciden y en qué no.</p>
      <div class="scroll"><table class="stack" id="tabla-catas"><thead><tr><th>Atributo</th><th class="num">Panel RATA</th><th class="num">Expertos</th><th class="num">Consumidores</th><th class="num">Productores</th><th class="num">Sus catas</th></tr></thead><tbody></tbody></table></div>
      <p class="muted small" id="catas-nota"></p>
    </div>
    <div class="card" id="caja-percibido">
      <h3>Lo que percibieron las personas</h3>
      <p class="muted small">Olores, sabores y sensaciones que escribieron quienes lo cataron, aunque no estén en la hoja del panel ni los detecten la nariz y la lengua electrónicas. Las marcadas «nuevo» no están en la rueda.</p>
      <div class="sentidos-grid" id="percibido-sentidos"></div>
      <h4>Defectos señalados</h4>
      <div class="bars" id="percibido-defectos"></div>
    </div>
    <form class="card stack hidden" id="form-cata" novalidate>
      <h3 id="cata-titulo">Catar este café</h3>
      <p class="muted" id="cata-ayuda">Califique de 1 a 9 con la hoja del panel RATA y marque hasta 8 notas.</p>
      <div class="form-grid" id="cata-atributos"></div>
      <fieldset class="notas"><legend>Notas de la hoja que percibió (hasta 8)</legend><div class="chips" id="cata-notas"></div></fieldset>
      <fieldset class="por-sentido"><legend>¿Sintió algo más? Escríbalo aunque no esté en la hoja</legend>
        <div class="stack"><p class="muted small">La nariz y la lengua electrónicas no detectan todo, y cada persona percibe distinto. Separe con comas; hasta 4 por sentido.</p>
        <div class="form-grid" id="cata-sentidos"></div></div>
      </fieldset>
      <fieldset class="defectos"><legend>Defectos (si notó alguno)</legend><div class="defectos-grid" id="cata-defectos"></div></fieldset>
      <div class="form-grid">
        <div class="field"><label for="cata-rol">Usted cata como</label><select id="cata-rol"></select></div>
        <div class="field"><label for="cata-palabra">Una palabra para este café</label><input id="cata-palabra" maxlength="40"></div>
        <div class="field"><label for="cata-compraria">¿Lo compraría?</label><select id="cata-compraria"></select></div>
        <div class="field"><label for="cata-donde">¿Dónde lo cató?</label><input id="cata-donde" maxlength="80" placeholder="vereda, finca, ciudad"></div>
      </div>
      <div class="field"><label for="cata-recuerdo">Su experiencia: un recuerdo o momento que le trae (opcional)</label><textarea id="cata-recuerdo" maxlength="300" rows="2"></textarea></div>
      <label class="check"><input type="checkbox" id="cata-compartir" checked> Compartir la cata en Voz de Origen (se publica cuando el administrador la revisa)</label>
      <label class="check" id="cata-acepta-caja"><input type="checkbox" id="cata-acepta"> Acepto que Voz de Origen guarde y publique lo que escribí, según la <a href="privacidad.html">política de tratamiento de datos</a> (Ley 1581 de 2012).</label>
      <div class="row"><button class="btn" type="submit" id="cata-guardar">Guardar cata</button></div>
    </form>
    <div class="card">
      <div class="row spread"><h3>Voces</h3><div class="tabs" role="group" aria-label="Filtrar por voz" id="filtro"></div></div>
      <div class="voces" id="voces"></div>
    </div>
    <form class="card stack hidden" id="form-exp" novalidate>
      <h3>Contar una experiencia con este café</h3>
      <p class="muted">Basado en la plantilla de registro de la rueda. No escriba datos personales: el recuerdo puede ser un lugar, un momento o una persona sin nombre.</p>
      <div class="form-grid">
        <div class="field"><label for="e-rol">Quién lo cuenta</label><select id="e-rol"></select></div>
        <div class="field"><label for="e-alias">Nombre o seudónimo (opcional)</label><input id="e-alias" maxlength="40"></div>
        <div class="field"><label for="e-palabra">Una palabra para este café</label><input id="e-palabra" maxlength="40"></div>
        <div class="field"><label for="e-analogo">¿A qué se parece?</label><input id="e-analogo" maxlength="80" placeholder="panela, mora, la greca de la abuela"></div>
        <div class="field"><label for="e-familia">Familia que sugiere</label><select id="e-familia"></select></div>
        <div class="field"><label for="e-donde">¿Dónde lo probó?</label><input id="e-donde" maxlength="80" placeholder="vereda, finca, ciudad"></div>
        <div class="field"><label for="e-intensidad">Intensidad (0 a 10)</label><input id="e-intensidad" type="number" min="0" max="10" step="1" inputmode="numeric"></div>
        <div class="field"><label for="e-gusto">¿Cuánto le gustó? (1 a 9)</label><input id="e-gusto" type="number" min="1" max="9" step="1" inputmode="numeric"></div>
        <div class="field"><label for="e-compraria">¿Lo compraría?</label><select id="e-compraria"></select></div>
      </div>
      <div class="field"><label for="e-recuerdo">Recuerdo o momento que le trae</label><textarea id="e-recuerdo" maxlength="300" rows="3"></textarea></div>
      <div class="stack hidden" id="e-con-cuenta">
        <label class="check"><input type="checkbox" id="e-compartir"> Compartir también en Voz de Origen para que otras personas la lean (se publica cuando el administrador la revisa)</label>
        <label class="check"><input type="checkbox" id="e-modo"> Modo cata: varias personas registran en este dispositivo, una tras otra</label>
      </div>
      <p class="muted small hidden" id="e-sin-cuenta">Su experiencia llega a Voz de Origen y se publica cuando el administrador la revisa. No se guarda su nombre real ni su correo: el seudónimo es opcional.</p>
      <label class="check" id="e-acepta-caja"><input type="checkbox" id="e-acepta"> Acepto que Voz de Origen guarde y publique lo que escribí, según la <a href="privacidad.html">política de tratamiento de datos</a> (Ley 1581 de 2012).</label>
      <div class="row"><button class="btn" type="submit" id="e-guardar">Guardar experiencia</button></div>
    </form>
  </section>

  <div class="card hidden mt" id="caja-exportar">
    <h2>Llevar los registros a la rueda</h2>
    <p>Descargue sus experiencias en el formato de la plantilla de registro de la rueda de Pitalito, para sumarlas a la categoría de esencia colombiana.</p>
    <button class="btn ghost" type="button" id="btn-csv">Descargar mis registros (CSV)</button>
  </div>
  <p class="muted small" id="nube-nota"></p>
  <p class="muted small">Voces del panel: 41 participantes (21 catadores básicos y 20 consumidores), 23 a 25 de octubre de 2026. Las palabras y los recuerdos están tal como se escribieron; solo se pasaron a minúsculas. Los registros de cada cuenta se guardan cifrados solo en este dispositivo; las experiencias compartidas se guardan en el servidor de Voz de Origen (Supabase) y solo se muestran después de que el administrador las aprueba.</p>
</main>
"""),
    'evidencia': ('Evidencia', 'evidencia', """
<main>
  <h1>Qué tan bien leen los instrumentos a un panel de café</h1>
  <p>Metaanálisis multisensorial del proyecto: 7 estudios con datos para combinar y un mapa de 23 estudios por sentido. En gusto y olfato los instrumentos predicen al panel con r ≈ 0,86–0,88; en vista, tacto y oído casi nunca se comparan contra un panel.</p>
  <p><a class="btn ghost" href="instrumentos.html">Instrumentos por sentido: lo medido y lo que falta</a></p>
  <div class="kpis">
    <div class="kpi"><b>0,86</b><span>gusto · IC 0,82–0,89 · I² = 0 %</span></div>
    <div class="kpi"><b>0,88</b><span>olfato · IC 0,78–0,94 · I² = 81 %</span></div>
    <div class="kpi"><b>0,78</b><span>con validación externa (frente a 0,89 cruzada)</span></div>
    <div class="kpi"><b>≈ 50</b><span>cafés para validar un modelo instrumental</span></div>
  </div>
  <div class="card"><h2>Dónde cae Pitalito</h2><p class="muted">Barra verde: combinado de la literatura con su IC 95 %. Cuadros rojos: los seis cafés de Pitalito. Línea punteada: correlación mínima significativa con seis cafés (0,81).</p><div class="fig" id="fig-donde"></div></div>
  <div class="card"><h2>Mapa por sentido</h2>
    <div class="scroll"><table class="stack"><thead><tr><th>Sentido</th><th>Estudio</th><th>Instrumento</th><th>Resultado</th><th>Se compara con</th></tr></thead><tbody id="tabla-mapa"></tbody></table></div>
  </div>
  <div class="card"><h2>Lo que todavía no comparé</h2><p>La nariz electrónica, el tribómetro (propuesta, sin construir) y los instrumentos de vista y oído de la literatura están reunidos en <a href="instrumentos.html">Instrumentos por sentido</a>.</p></div>
</main>
"""),
    'ajustes': ('Cuenta', 'ajustes', """
<main>
  <h1>Mi cuenta</h1>
  <div id="estado"></div>
  <div class="grid-2">
    <form class="card stack" id="form-perfil" novalidate>
      <h2>Perfil</h2>
      <div class="field"><label for="p-nombre">Nombre</label><input id="p-nombre" maxlength="80"></div>
      <div class="form-grid"><div class="field"><label for="p-municipio">Municipio</label><input id="p-municipio" maxlength="60"></div><div class="field"><label for="p-depto">Departamento</label><input id="p-depto" maxlength="60"></div></div>
      <div class="field"><label for="p-tipo">Tipo de cuenta</label><select id="p-tipo"></select></div>
      <button class="btn" type="submit">Guardar perfil</button>
    </form>
    <form class="card stack" id="form-clave" method="post" novalidate>
      <h2>Cambiar contraseña</h2>
      <div class="field"><label for="c-actual">Contraseña actual</label><input id="c-actual" type="password" autocomplete="current-password" maxlength="128"></div>
      <div class="field"><label for="c-nueva">Nueva contraseña</label><input id="c-nueva" type="password" autocomplete="new-password" maxlength="128"></div>
      <div class="field"><label for="c-nueva2">Repita la nueva</label><input id="c-nueva2" type="password" autocomplete="new-password" maxlength="128"></div>
      <button class="btn" type="submit">Cambiar contraseña</button>
    </form>
    <form class="card stack" id="form-codigo" method="post" novalidate>
      <h2>Código de recuperación</h2>
      <p id="rec-estado">Con él se pone una contraseña nueva si la olvida. Si lo perdió o cree que alguien lo vio, genere uno nuevo: el anterior deja de servir.</p>
      <div class="field"><label for="g-clave">Contraseña actual</label><input id="g-clave" type="password" autocomplete="current-password" maxlength="128"></div>
      <button class="btn" type="submit" id="g-generar">Generar código nuevo</button>
      <div id="g-codigo" class="stack hidden"></div>
    </form>
    <div class="card stack">
      <h2>Respaldo</h2>
      <p>Descargue sus datos en JSON para guardarlos o llevarlos a otro dispositivo. El archivo no está cifrado: guárdelo en un lugar seguro.</p>
      <div class="row"><button class="btn" type="button" id="btn-respaldo">Descargar respaldo</button><button class="btn ghost" type="button" id="btn-csv">Lotes en CSV</button></div>
      <div class="field"><label for="in-importar">Restaurar desde un respaldo</label><input id="in-importar" type="file" accept="application/json,.json"></div>
    </div>
    <form class="card stack" id="form-borrar" method="post" novalidate>
      <h2>Borrar cuenta</h2>
      <p>Borra la cuenta y todos sus datos de este dispositivo. No se puede deshacer.</p>
      <div class="field"><label for="b-clave">Contraseña</label><input id="b-clave" type="password" autocomplete="current-password" maxlength="128"></div>
      <button class="btn danger" type="submit">Borrar mi cuenta</button>
    </form>
  </div>
</main>
"""),
    'instrumentos': ('Instrumentos por sentido', 'instrumentos', """
<main>
  <h1>Instrumentos por sentido: lo que medí y lo que falta</h1>
  <p class="lead">En Pitalito comparé contra el panel la lengua electrónica, la absorbancia a 420 nm y los atributos de la cata. La nariz electrónica la medí pero todavía no tiene un modelo contra el panel, el tribómetro es una propuesta sin construir y otros instrumentos solo aparecen en la literatura. Esta página reúne los cinco sentidos y su integración.</p>
  <div class="leyenda" aria-label="Estados">
    <span class="tag ok">Medido y comparado con el panel</span>
    <span class="tag warn">Medido, sin modelo contra el panel</span>
    <span class="tag prop">Propuesta, sin construir</span>
    <span class="tag">No medido en Pitalito</span>
  </div>

  <div class="card"><h2>Resumen</h2>
    <div class="scroll"><table class="stack resumen">
      <thead><tr><th>Sentido</th><th>En Pitalito</th><th>Estado</th><th>Instrumentos que no comparé</th></tr></thead>
      <tbody>
        <tr><td data-l="Sentido">Gusto</td><td data-l="En Pitalito">Lengua electrónica TS-5000Z</td><td data-l="Estado"><span class="tag ok">Comparado</span></td><td data-l="Sin comparar">NIR</td></tr>
        <tr><td data-l="Sentido">Olfato</td><td data-l="En Pitalito">Nariz electrónica de 10 sensores</td><td data-l="Estado"><span class="tag warn">Sin modelo</span></td><td data-l="Sin comparar">Cromatografía de gases, HS-SPME-MS, NIR + nariz</td></tr>
        <tr><td data-l="Sentido">Vista</td><td data-l="En Pitalito">UV-Vis a 420 nm</td><td data-l="Estado"><span class="tag ok">Comparado</span></td><td data-l="Sin comparar">Colorímetro CIELAB, analizador de tueste, visión artificial</td></tr>
        <tr><td data-l="Sentido">Tacto</td><td data-l="En Pitalito">Canal AE1 de la lengua</td><td data-l="Estado"><span class="tag ok">Comparado</span></td><td data-l="Sin comparar">Tribómetro <span class="tag prop">Propuesta</span></td></tr>
        <tr><td data-l="Sentido">Oído</td><td data-l="En Pitalito">No medido</td><td data-l="Estado"><span class="tag">No medido</span></td><td data-l="Sin comparar">Acústica del tueste, ruido de la sala de cata</td></tr>
        <tr><td data-l="Sentido">Integración</td><td data-l="En Pitalito">Atributos de la cata</td><td data-l="Estado"><span class="tag ok">Comparado</span></td><td data-l="Sin comparar">EEG, variables de proceso</td></tr>
      </tbody>
    </table></div>
  </div>

  <div class="sentidos">
    <article class="card sentido" id="gusto">
      <h2>Gusto <span class="tag ok">Comparado</span></h2>
      <h3>En Pitalito</h3>
      <p>La lengua electrónica siguió la acidez del panel (r = 0,81) pero no el amargor (r = −0,18).</p>
      <h3>Sin comparar</h3>
      <p><b>NIR (espectroscopía de infrarrojo cercano).</b> En la literatura alcanza un r combinado de 0,83 contra el panel en atributos gustativos (Tolessa 2016; Ribeiro 2011; Baqueta 2019).</p>
      <h3>Qué falta</h3>
      <p>Validar la lengua con unos 50 cafés y con cafés externos al ajuste.</p>
    </article>

    <article class="card sentido" id="olfato">
      <h2>Olfato <span class="tag warn">Sin modelo</span></h2>
      <h3>En Pitalito</h3>
      <p>Medí una nariz electrónica de 10 sensores. Distinguió patrones de aroma, pero no separó los seis cafés, así que no la incluí en el análisis contra el panel.</p>
      <h3>Sin comparar</h3>
      <ul>
        <li><b>Cromatografía de gases:</b> r = 0,89–0,95 contra el panel (Ribeiro 2009 y 2012).</li>
        <li><b>HS-SPME-MS:</b> R² = 0,54–0,82 en 150 cafés (Liberto 2019).</li>
        <li><b>Nariz de óxidos metálicos:</b> R² = 0,88 en lo frutal, en café verde (Cascos 2024).</li>
        <li><b>NIR + nariz:</b> R = 0,91 en descriptores (Wu 2024).</li>
      </ul>
      <h3>Qué falta</h3>
      <p>Un modelo de la nariz contra el panel. Es el sentido con la evidencia más fuerte (r combinado 0,88) y el que más le falta a Pitalito.</p>
    </article>

    <article class="card sentido" id="vista">
      <h2>Vista <span class="tag ok">Comparado</span></h2>
      <h3>En Pitalito</h3>
      <p>La absorbancia a 420 nm fue de 0,59 en Caturro a 0,93 en Bourbon rosado. Su correlación con las ocho familias quedó entre −0,45 y 0,45, y al predecirlas dejando un café fuera el R² medio fue −0,61. El color informa sobre el tueste y la extracción, no sobre las notas del panel.</p>
      <h3>Sin comparar</h3>
      <ul>
        <li><b>Visión artificial:</b> clasifica el grado de tueste (Leme 2018; García Rivas 2025).</li>
        <li><b>Colorimetría de la bebida:</b> el color cambia con el tueste y la temperatura (Yeager 2022).</li>
      </ul>
      <p class="muted">Ninguno de estos estudios compara el color contra un panel.</p>
      <h3>Cómo medirlo y con qué equipos</h3>
      <div class="scroll"><table class="stack equipos">
        <thead><tr><th>Equipo</th><th>Qué mide</th><th>Muestra</th><th>Costo</th></tr></thead>
        <tbody>
          <tr><td data-l="Equipo"><b>Espectrofotómetro UV-Vis</b> (el de este proyecto)</td><td data-l="Qué mide">Absorbancia a 420 nm: qué tan oscura es la bebida</td><td data-l="Muestra">Bebida filtrada en cubeta de 1 cm</td><td data-l="Costo">Medio; está en los laboratorios de la universidad</td></tr>
          <tr><td data-l="Equipo"><b>Colorímetro CIELAB</b> (por ejemplo, Konica Minolta CR-400)</td><td data-l="Qué mide">L* (claro–oscuro), a* (verde–rojo), b* (azul–amarillo)</td><td data-l="Muestra">Café molido en una cápsula, o la bebida en una celda</td><td data-l="Costo">Medio a alto; hay versiones portátiles más económicas</td></tr>
          <tr><td data-l="Equipo"><b>Analizador de tueste</b> (escala Agtron; por ejemplo, Agtron, Lighttells o ColorTrack)</td><td data-l="Qué mide">Grado de tueste con luz infrarroja, en un número</td><td data-l="Muestra">Grano o molido</td><td data-l="Costo">Medio; lo usan tostadores. Opción barata: las fichas de color de tueste de la SCA</td></tr>
          <tr><td data-l="Equipo"><b>Visión artificial</b></td><td data-l="Qué mide">Color y forma en fotos (RGB pasado a L*a*b*); clasifica el tueste</td><td data-l="Muestra">Grano, molido o la taza</td><td data-l="Costo">Bajo: celular, caja de luz y tarjeta de color</td></tr>
        </tbody>
      </table></div>
      <h3>Pasos para repetirlo</h3>
      <ol>
        <li><b>Preparar igual siempre:</b> la misma proporción de café y agua, la misma molienda, la misma temperatura y el mismo tiempo que en la cata.</li>
        <li><b>Absorbancia a 420 nm:</b> filtrar la bebida, dejarla a temperatura ambiente, hacer el blanco con agua y medir por triplicado en cubeta de espectrofotómetro. En este proyecto la bebida se diluyó 1:10; si pasa de 1,0 de absorbancia, diluir más y anotar cuánto.</li>
        <li><b>Color L*a*b* sin colorímetro:</b> en vino tinto, las coordenadas CIELAB se calculan desde la transmitancia a 420, 520 y 620 nm, con un error menor a 3 unidades CIELAB en el 97 % de los vinos (<a href="https://investigacion.unirioja.es/documentos/5bbc5d56b7506047d09b67ed" rel="noopener">Juárez et al., 1997</a>). La lectura a 420 nm ya está; con las otras dos en las mismas cubetas se podría probar en café, que todavía no se ha validado.</li>
        <li><b>Colorímetro o analizador:</b> calibrar con la placa blanca del equipo, llenar la cápsula al ras con el molido y medir en tres puntos.</li>
        <li><b>Fotos:</b> dentro de una caja de luz blanca (luz de día, sin sombras), con fondo gris y una tarjeta de color en cada foto para corregir la cámara; siempre a la misma distancia y sin flash.</li>
        <li><b>Con las personas:</b> servir en taza blanca, con luz blanca o natural, y anotar en la cata, en «Vista», el color, la claridad, la crema y los aceites. Así se puede comparar lo que mide el equipo con lo que ve la gente.</li>
      </ol>
      <h3>Qué falta</h3>
      <p>Medir la absorbancia a 420 nm en más cafés y comparar el color (L*a*b* o Agtron) y lo que las personas ven en la taza contra el panel.</p>
    </article>

    <article class="card sentido" id="tacto">
      <h2>Tacto <span class="tag prop">Tribómetro en propuesta</span></h2>
      <h3>En Pitalito</h3>
      <p>Usé el canal de astringencia de la lengua (AE1) como aproximación. Fue en sentido contrario al panel (r = −0,59).</p>
      <h3>Sin comparar</h3>
      <p><b>Tribómetro:</b> mide la fricción entre dos superficies lubricadas con saliva y la bebida. Propongo construirlo para medir la astringencia del café; todavía no existe.</p>
      <p>Se apoya en Brossard 2016, donde la fricción con saliva explicó la astringencia con R² = 0,93. Ese resultado es de vino tinto, no de café.</p>
      <h3>Qué falta</h3>
      <p>Construir el tribómetro y compararlo con la astringencia que puntúa el panel.</p>
    </article>

    <article class="card sentido" id="oido">
      <h2>Oído <span class="tag">No medido</span></h2>
      <h3>En Pitalito</h3>
      <p>No medí sonido.</p>
      <h3>Sin comparar</h3>
      <ul>
        <li><b>Acústica del tueste:</b> el primer crack es más fuerte y grave que el segundo (Wilson 2014); el NIR <i>in situ</i> predice sus tiempos (Yergenson 2020) y un bosque aleatorio los detecta con 95,7 % de exactitud (Shi 2026). Sirve para controlar el tueste, no para predecir al panel.</li>
        <li><b>Ruido de la sala:</b> con unos 85 dBA los consumidores percibieron menos dulzor, amargor, acidez y aroma del mismo café (Bravo-Moncayo 2020).</li>
        <li><b>Música y gusto:</b> una banda sonora aguda y suave hizo más dulce un caramelo agridulce, y una grave de metales lo hizo más amargo (Crisinel et al. 2012). El efecto aparece si suena antes o durante la prueba, no después (Wang, Spence y Knoeferle 2020). En café no se ha probado contra un panel; en <a href="taza.html">Su taza</a> hay un paisaje sonoro para ensayarlo.</li>
      </ul>
      <h3>Qué falta</h3>
      <p>Controlar el ruido de la sala en las próximas catas y probar si el paisaje sonoro cambia lo que percibe el panel.</p>
    </article>

    <article class="card sentido" id="integracion">
      <h2>Integración <span class="tag ok">Comparado</span></h2>
      <h3>En Pitalito</h3>
      <p>Los atributos de la cata predijeron el agrado con r = 0,89 y un error de 0,22 puntos en la escala de 1 a 9.</p>
      <h3>Sin comparar</h3>
      <ul>
        <li><b>EEG:</b> el electroencefalograma de un panel experto predijo atributos con sujetos fuera del ajuste (Bilucaglia 2025).</li>
        <li><b>Variables de proceso:</b> predijeron el puntaje SCA con R² = 0,53 y un error de 0,80 puntos (Ferraz 2026).</li>
      </ul>
    </article>
  </div>

  <div class="card"><h2>Hoja de ruta</h2>
    <ol class="ruta">
      <li><b>Unos 50 cafés.</b> Más lotes por variedad y proceso, con altitud y suelo, para validar un modelo con todos los canales en cafés externos.</li>
      <li><b>Los sentidos sin comparar.</b> Un modelo de la nariz electrónica, el tribómetro para la astringencia y la absorbancia a 420 nm con más cafés, todos contra el panel.</li>
      <li><b>Condiciones de cata.</b> Controlar el ruido de la sala y seguir con el registro de memoria sensorial.</li>
    </ol>
    <p class="muted">Cuando existan esos datos se podrán cargar en Voz de Origen para que sus predicciones dejen de ser exploratorias. Las cifras de la literatura vienen del <a href="evidencia.html">metaanálisis</a>.</p>
  </div>
</main>
"""),
    'acerca': ('Acerca', 'acerca', """
<main>
  <h1>Acerca de Voz de Origen</h1>
  <div class="grid-2">
    <div class="card">
      <h2>El proyecto</h2>
      <p>Voz de Origen es el Proyecto de Desarrollo Profesional «Lengua electrónica, cata participativa y metaanálisis multisensorial: cafés de Pitalito, Huila, frente a la evidencia instrumental» (Universidad de los Andes). Autor: David Felipe González Pérez. Asesores: Diego Pradilla y Juliana Quintana Rojas.</p>
      <p>Un panel de 41 catadores evaluó seis cafés con un protocolo RATA adaptado del Coffee Value Assessment, y se midieron con una lengua electrónica TS-5000Z y por absorbancia a 420 nm.</p>
    </div>
    <div class="card">
      <h2>Los modelos y sus límites</h2>
      <ul>
        <li><b>Estimador por finca:</b> perfil base por variedad ajustado por proceso, tueste y altitud. Bourbon, Geisha y Papayo salen del panel; las demás variedades son aproximaciones.</li>
        <li><b>Modelo instrumental (PLS):</b> ocho canales de la lengua y absorbancia a 420 nm. R² = 0,97 dentro de la muestra; dejando un café fuera, R² negativo.</li>
        <li><b>Índice de gusto:</b> orientativo de 1 a 10, con un equivalente lineal tipo SCA. No está calibrado contra catadores Q.</li>
        <li><b>Optimización:</b> recorre las combinaciones de proceso y tueste sobre el estimador; se volverá confiable cuando el modelo se valide con unos 50 cafés.</li>
      </ul>
    </div>
    <div class="card">
      <div class="row spread"><h2>Proyección: patrones por sentido</h2><span class="tag prop">Proyecto futuro</span></div>
      <p>Hoy la app necesita que alguien cate o mida cada café. El siguiente proyecto es aprender <b>patrones por sentido</b>: para la nariz (aromas), la lengua (sabores), la boca (cuerpo y textura), y también el oído y la vista de la literatura multisensorial, que permitan estimar el perfil de un café sin medirlo todo cada vez.</p>
      <p>Por eso cada cata se guarda ya ordenada para ese fin: los 9 atributos de la hoja, las notas, lo que cada persona percibió por sentido aunque los instrumentos no lo detecten, los defectos con su intensidad y el grupo de quien cata (panel, expertos, consumidores, productores). Con suficientes catas y mediciones de nariz y lengua electrónicas, esos datos permitirían entrenar y validar los patrones café por café.</p>
    </div>
    <div class="card">
      <h2>Seguridad y privacidad</h2>
      <ul>
        <li>Cuentas sin servidor: las fincas, los lotes y los registros de cada cuenta se guardan cifrados solo en el navegador del dispositivo.</li>
        <li>Experiencias compartidas y visitas en Supabase: la página usa solo la clave publicable, las tablas tienen reglas de seguridad por fila (RLS), las experiencias entran como pendientes y solo un administrador las publica. Las visitas se cuentan por página y por día, sin cookies ni datos personales, y no se cuentan si el navegador pide no rastrear.</li>
        <li>Contraseña → PBKDF2-SHA-256 con 310 000 iteraciones y sal aleatoria → clave AES-GCM de 256 bits que cifra la bóveda de la cuenta.</li>
        <li>La clave de sesión es no extraíble y la sesión vence a los 30 minutos sin actividad.</li>
        <li>Política de seguridad de contenido estricta con Trusted Types: solo se ejecutan los scripts del propio sitio, sin librerías externas, el navegador no deja convertir texto en código y la página solo se conecta con el servidor de Voz de Origen en Supabase.</li>
        <li>Tres tipos de cuenta (caficultor, experto y consumidor): cada uno ve su menú y su panel, y solo puede publicar con los roles de su tipo.</li>
        <li>El administrador modera con contraseña y un código de una app autenticadora (doble factor).</li>
        <li>Compartir exige aceptar la <a href="privacidad.html">política de tratamiento de datos</a> (Ley 1581 de 2012).</li>
      </ul>
    </div>
    <div class="card">
      <h2>Referencias de las recomendaciones</h2>
      <p class="muted">Tomadas de la revisión bibliográfica del proyecto: Pajuelo-Muñoz (2026), de Melo Oliveira (2025), Benedicto (2023), Zakidou (2021), Vezzulli (2023), Barahona (2020), di Donfrancesco y Chambers (2019, Food Research International 116), Avelino et al. (2005, J. Sci. Food Agric. 85), Bravo-Moncayo et al. (2020, Food Quality and Preference 86).</p>
      <h2>Referencias de la proyección de suelo</h2>
      <p class="muted">Jiménez-Salgado et al. (1997, Appl. Environ. Microbiol. 63(9)); Adriano Anaya et al. (2011, biofertilización de café orgánico en vivero, Chiapas); Santana-Aragone et al. (2017, European Scientific Journal 13); Alcarraz Curi et al. (2019, Biotecnología Vegetal 19); Giraldo-Sanclemente et al. (2025, Frontiers in Agronomy 7); Farfán-Valencia et al. (2016, Avances Técnicos Cenicafé 464); Van den Meersche et al. (2019); Tibasiima et al. (2023, Sustainability 15, 2453); Oliva et al. (2024, J. Agric. Food Res. 8, 101347); Vaast et al. (2005); Chávez Tinoco et al. (2026, Antonie van Leeuwenhoek; preprint doi:10.21203/rs.3.rs-8555286/v1); Cazelato Colombo et al. (2023, preprint, doi:10.21203/rs.3.rs-3398325/v1); Mengesha, Berhanu y Teshale (2026, Total Environment Microbiology 2, 100060); Soto-Pinto et al. (2000, Agric. Ecosyst. Environ. 80, 61–69); Staver et al. (2001, Agroforestry Systems 53, 151–170).</p>
    </div>
  </div>
</main>
"""),
}
PAGINAS.update({
    'taza': ('Su taza', 'taza', """
<main>
    <h1>Su taza: ¿a qué sabrá su café?</h1>
    <p class="lead">Escriba lo que dice la bolsa y Voz de Origen predice a qué sabrá, si le va a gustar, cómo servirlo, dónde queda frente a otros orígenes del mundo y qué sonido lo acompaña. Todo sale del panel de 41 personas que cató seis cafés de Pitalito y de estudios publicados; es una guía para probar, no un veredicto.</p>
  <div class="grid-2">
    <form class="card stack" id="form-taza" novalidate>
      <h2>Su café</h2>
      <div class="field"><label for="t-origen">¿Qué café va a tomar?</label><select id="t-origen"></select></div>
      <div id="t-etiqueta" class="form-grid">
        <div class="field"><label for="t-variedad">Variedad</label><select id="t-variedad"></select></div>
        <div class="field"><label for="t-proceso">Proceso</label><select id="t-proceso"></select></div>
        <div class="field"><label for="t-altitud">Altitud (m s. n. m., opcional)</label><input id="t-altitud" type="number" inputmode="numeric" min="800" max="2600" step="10" placeholder="1700"></div>
      </div>
      <div class="field"><label for="t-tueste">Tueste</label><select id="t-tueste"></select></div>
      <p class="muted small" id="t-nota-modelo"></p>
    </form>
    <div class="card stack" id="t-sabra" aria-live="polite">
      <h2>¿A qué sabrá?</h2>
      <div class="bars" id="t-barras"></div>
      <div id="t-notas"></div>
      <p class="small" id="t-parecido"></p>
    </div>
  </div>

  <div class="card stack" id="t-gusto">
    <div class="row spread"><h2>¿Me va a gustar?</h2><span class="tag prop">Predicción</span></div>
    <div class="kpis" id="t-cifras"></div>
    <p class="muted small" id="t-gusto-nota"></p>
    <h3>Los seis cafés de Pitalito, ordenados para usted</h3>
    <div class="scroll"><table class="stack" id="t-ranking"><thead><tr><th>Café</th><th class="num">Predicho para el panel</th><th class="num">Predicho para usted</th><th class="num">Lo que le dio el panel</th></tr></thead><tbody></tbody></table></div>
    <p class="muted small" id="t-pesos"></p>
  </div>

  <div class="grid-2">
    <div class="card stack">
      <h2>Cómo servirlo</h2>
      <div class="form-grid">
        <div class="field"><label for="t-temp">¿Cómo lo va a tomar?</label><select id="t-temp"><option value="caliente">Caliente (70 a 55 °C)</option><option value="tibio">Tibio o frío (40 a 25 °C)</option></select></div>
        <div class="field"><label for="t-lugar">¿Dónde?</label><select id="t-lugar"><option value="tranquilo">Un lugar tranquilo</option><option value="ruidoso">Un lugar ruidoso</option></select></div>
        <div class="field"><label for="t-taza">Taza</label><select id="t-taza"><option value="blanca">Blanca</option><option value="transparente">Transparente</option><option value="azul">Azul</option><option value="otra">Otra</option></select></div>
      </div>
      <ul class="consejos" id="t-servir"></ul>
    </div>
    <div class="card stack">
      <h2>Su café frente al mundo</h2>
      <p class="small">Cada origen deja una firma química distinta en el aroma. Este eje ubica su café entre lo frutal-floral y lo tostado, junto a los seis cafés de Pitalito.</p>
      <svg id="t-mundo" viewBox="0 0 640 236" role="img" aria-label="Eje de frutal-floral a tostado con su café y los seis cafés de Pitalito"></svg>
      <ul class="small" id="t-mundo-texto"></ul>
    </div>
  </div>

  <div class="card stack" id="t-sonido">
    <div class="row spread"><h2>Paisaje sonoro para catarlo</h2><span class="tag prop">Para probar</span></div>
    <p>Lo que se oye cambia lo que se saborea: los sonidos agudos y suaves acompañan lo dulce, y los graves y metálicos, lo amargo. El efecto aparece si el sonido suena antes o durante la cata, no después. Ponga el sonido, tome un sorbo y anote en su cata si cambió algo.</p>
    <div class="row">
      <button class="btn" type="button" id="t-son-acorde">Acorde con su café</button>
      <button class="btn ghost" type="button" id="t-son-dulce">Realzar el dulzor</button>
      <button class="btn ghost" type="button" id="t-son-amargo">Realzar lo tostado</button>
      <button class="btn ghost" type="button" id="t-son-parar" disabled>Detener</button>
    </div>
    <p class="muted small" id="t-son-estado" role="status"></p>
  </div>

  <div class="card">
    <h2>De dónde sale cada predicción</h2>
    <ul class="small" id="t-fuentes"></ul>
  </div>
  <div id="estado" role="status" aria-live="polite"></div>
</main>
"""),
    'privacidad': ('Tratamiento de datos', 'estatico', """
<main class="prosa">
  <h1>Política de tratamiento de datos personales</h1>
  <p class="lead">Voz de Origen es un prototipo académico. Esta política explica qué datos se guardan, dónde y para qué, conforme a la Ley 1581 de 2012 y el Decreto 1377 de 2013 de Colombia.</p>
  <h2>Responsable</h2>
  <p>David Felipe González Pérez, estudiante de la Universidad de los Andes (Bogotá, Colombia), dentro de su Proyecto de Desarrollo Profesional. Contacto: <a href="mailto:df.gonzalezp1@uniandes.edu.co">df.gonzalezp1@uniandes.edu.co</a>.</p>
  <h2>Qué datos se tratan</h2>
  <ul>
    <li><b>Cuentas de caficultores, expertos y consumidores.</b> Nombre o seudónimo, municipio, fincas, lotes, cafés y registros. Se guardan cifrados (AES-GCM con una clave que sale de su contraseña) solo en el navegador de su dispositivo. El responsable no tiene acceso a ellos y no viajan a ningún servidor.</li>
    <li><b>Lo que usted decide compartir.</b> Si marca «compartir» y acepta esta política, se envían a Voz de Origen el café o la marca, su rol (caficultor, catador, consumidor…), el seudónimo que escriba, la palabra, el análogo, la familia, el lugar donde lo probó, el recuerdo, los puntajes de la cata y si lo compraría. No se pide correo, teléfono ni documento.</li>
    <li><b>Visitas.</b> Solo se cuenta cuántas veces se abre cada página por día. No se usan cookies ni se guardan la IP ni identificadores. Si su navegador pide «no rastrear», la visita no se cuenta.</li>
    <li><b>Control de abuso.</b> Para limitar los envíos seguidos se guarda por un día una huella irreversible (md5) de la dirección IP, que no se muestra a nadie y se borra automáticamente.</li>
  </ul>
  <h2>Para qué</h2>
  <p>Mostrar en Voz de Origen las experiencias y catas de cada café, construir la rueda de sabores de Pitalito con referencias del territorio, devolver al caficultor lo que expertos y consumidores dicen de su café y analizar los resultados con fines académicos, sin identificar a las personas.</p>
  <h2>Revisión antes de publicar</h2>
  <p>Todo lo compartido entra como pendiente y solo se publica cuando el administrador lo revisa. Se rechaza lo que contenga datos personales de otras personas, información sensible u ofensiva, o que no tenga relación con el café. No escriba nombres completos, teléfonos ni direcciones en el recuerdo.</p>
  <h2>Dónde se guardan</h2>
  <p>Lo compartido se guarda en Supabase, un servicio de base de datos que actúa como encargado y cuyos servidores pueden estar fuera de Colombia; la página se sirve desde GitHub Pages. Ninguno de los dos recibe los datos cifrados de las cuentas.</p>
  <h2>Sus derechos</h2>
  <p>Usted puede conocer, actualizar, rectificar y pedir que se borre lo que compartió, y revocar esta autorización, escribiendo al correo del responsable con el café, la fecha y el seudónimo que usó. La respuesta llegará en un máximo de 15 días hábiles. También puede acudir a la Superintendencia de Industria y Comercio. Lo guardado en su dispositivo lo borra usted mismo desde «Cuenta → Borrar cuenta».</p>
  <h2>Menores de edad</h2>
  <p>Los menores de 18 años solo deben compartir experiencias con autorización de su madre, padre o acudiente.</p>
  <p class="muted small">Vigente desde el 30 de noviembre de 2026.</p>
</main>
"""),
    '404': ('Página no encontrada', 'estatico', """
<main class="prosa">
  <h1>No encontramos esta página</h1>
  <p>Puede que el enlace esté mal escrito o que la página ya no exista.</p>
  <p class="row"><a class="btn" href="index.html">Ir al inicio</a><a class="btn ghost" href="experiencias.html">Ver los cafés</a></p>
</main>
"""),
    'admin': ('Administración', 'admin', """
<main>
  <h1>Administración de Voz de Origen</h1>
  <div id="estado"></div>
  <form class="card stack" id="form-admin" method="post" autocomplete="on" novalidate>
    <h2>Ingresar como administrador</h2>
    <p class="muted">Esta cuenta es la de Supabase (Authentication), no una cuenta de Voz de Origen. Además de la contraseña pide un código de una app autenticadora. La sesión vive solo en esta pestaña y se cierra al recargar o a la hora.</p>
    <div class="form-grid">
      <div class="field"><label for="ad-correo">Correo</label><input id="ad-correo" name="username" type="email" autocomplete="username" required maxlength="120"></div>
      <div class="field"><label for="ad-clave">Contraseña</label><input id="ad-clave" name="password" type="password" autocomplete="current-password" required maxlength="128"></div>
    </div>
    <div class="row"><button class="btn" type="submit" id="ad-entrar">Ingresar</button><button class="btn ghost" type="button" id="ad-olvido">¿Olvidó la contraseña?</button></div>
  </form>
  <form class="card stack hidden" id="form-olvido" method="post" novalidate>
    <h2>Recuperar la contraseña de administrador</h2>
    <p class="muted">Supabase le envía un correo con un enlace que lo trae de vuelta a esta página para poner una contraseña nueva. Si tiene activado el doble factor, también le pedirá el código de la app autenticadora.</p>
    <div class="field"><label for="ol-correo">Correo</label><input id="ol-correo" name="username" type="email" autocomplete="username" required maxlength="120"></div>
    <div class="row"><button class="btn" type="submit" id="ol-enviar">Enviar enlace</button><button class="btn ghost" type="button" id="ol-volver">Volver</button></div>
  </form>
  <form class="card stack hidden" id="form-nueva" method="post" novalidate>
    <h2>Contraseña nueva de administrador</h2>
    <p class="muted" id="nv-quien"></p>
    <div class="form-grid">
      <div class="field"><label for="nv-clave">Contraseña nueva (12 caracteres o más)</label><input id="nv-clave" name="new-password" type="password" autocomplete="new-password" required minlength="12" maxlength="128"></div>
      <div class="field"><label for="nv-clave2">Repítala</label><input id="nv-clave2" name="new-password-2" type="password" autocomplete="new-password" required minlength="12" maxlength="128"></div>
    </div>
    <div class="row"><button class="btn" type="submit" id="nv-guardar">Guardar contraseña</button></div>
  </form>
  <form class="card stack hidden" id="form-mfa" method="post" novalidate>
    <h2>Segundo factor</h2>
    <div id="mfa-registro" class="stack hidden">
      <p>Es la primera vez: escanee este código con su app autenticadora (Google Authenticator, Microsoft Authenticator, Authy…) y escriba el código de 6 dígitos que le muestra.</p>
      <img id="mfa-qr" alt="Código QR para registrar Voz de Origen en la app autenticadora" width="200" height="200">
      <p class="muted small">Si no puede escanear, escriba esta clave en la app: <code id="mfa-secreto"></code></p>
    </div>
    <p id="mfa-pide" class="hidden">Escriba el código de 6 dígitos de su app autenticadora.</p>
    <div class="field"><label for="mfa-codigo">Código</label><input id="mfa-codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="7" pattern="[0-9 ]{6,7}"></div>
    <div class="row"><button class="btn" type="submit" id="mfa-verificar">Verificar</button><button class="btn ghost" type="button" id="mfa-cancelar">Cancelar</button></div>
  </form>
  <section id="vista-admin" class="stack hidden">
    <div class="row spread"><p class="muted" id="ad-quien"></p><button class="btn ghost" type="button" id="ad-salir">Salir</button></div>
    <div class="kpis" id="ad-kpis"></div>
    <div class="card">
      <div class="row spread"><h2>Cafés para publicar</h2><div class="tabs" role="group" aria-label="Estado de los cafés" id="ad-filtro-cafes"></div></div>
      <div class="voces" id="ad-cafes"></div>
    </div>
    <div class="card">
      <div class="row spread"><h2>Experiencias y catas para moderar</h2><div class="tabs" role="group" aria-label="Estado" id="ad-filtro"></div></div>
      <div class="voces" id="ad-lista"></div>
    </div>
    <div class="card">
      <div class="row spread"><h2>Visitas</h2><div class="tabs" role="group" aria-label="Periodo" id="ad-periodo"></div></div>
      <div class="bars" id="ad-dias"></div>
      <div class="scroll mt"><table id="ad-paginas"><thead><tr><th>Página</th><th class="num">Vistas</th><th class="num">Hoy</th></tr></thead><tbody></tbody></table></div>
      <p class="muted small">Vistas de página por día, sin cookies ni datos personales. No se cuentan las visitas de navegadores que piden no rastrear ni las de esta página.</p>
    </div>
    <div class="card"><h2>Mantenimiento</h2><p class="muted">La prueba automática contra el servidor deja registros con el seudónimo «prueba-automatica». Este botón los borra.</p><button class="btn ghost" type="button" id="ad-pruebas">Borrar registros de prueba</button></div>
  </section>
</main>
"""),
})

ICONO = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#1F5135"/><ellipse cx="13" cy="17" rx="7" ry="9.5" fill="#C0283E"/><ellipse cx="20.5" cy="15" rx="6.5" ry="8.5" fill="#E04B5D"/><path d="M13 8.5C11 14 15 20 13 26.5" stroke="#7A1424" stroke-width="1.5" fill="none"/></svg>"""


def main():
    SALIDA.mkdir(exist_ok=True)
    csp = '' if SIN_CSP else f'<meta http-equiv="Content-Security-Policy" content="{CSP}">\n'
    for nombre, (titulo, script, cuerpo) in PAGINAS.items():
        html = HEAD.format(csp=csp, titulo=titulo) + cuerpo.strip() + '\n' + FOOT.format(script=script)
        if nombre == 'admin':
            html = html.replace('<meta name="referrer"', '<meta name="robots" content="noindex, nofollow">\n<meta name="referrer"', 1)
        (SALIDA / f'{nombre}.html').write_text(html, encoding='utf-8')
    publicas = ['index', 'taza', 'experiencias', 'evidencia', 'instrumentos', 'acerca', 'cuenta', 'privacidad']
    base = 'https://deedado71.github.io/CafeColombia/'
    (SALIDA / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                                       + ''.join(f'  <url><loc>{base}{"" if p == "index" else p + ".html"}</loc></url>\n' for p in publicas)
                                       + '</urlset>\n', encoding='utf-8')
    (SALIDA / 'robots.txt').write_text(f'User-agent: *\nDisallow: /CafeColombia/admin.html\nSitemap: {base}sitemap.xml\n', encoding='utf-8')
    (RAIZ / 'img').mkdir(exist_ok=True)
    (RAIZ / 'img' / 'icono.svg').write_text(ICONO, encoding='utf-8')
    print('páginas:', len(PAGINAS), '→', SALIDA)


if __name__ == '__main__':
    main()
