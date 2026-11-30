"""Genera las páginas HTML de CaféHuila con la misma cabecera de seguridad.

Uso: python3 tools/build_pages.py [--sin-csp]
--sin-csp genera una copia para la vista previa en claude.ai, que ya aplica su propia política.
"""
import pathlib
import sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
SIN_CSP = '--sin-csp' in sys.argv
SALIDA = RAIZ / 'dist-preview' if SIN_CSP else RAIZ

CSP = ("default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; "
       "connect-src 'self'; manifest-src 'self'; form-action 'none'; base-uri 'none'; upgrade-insecure-requests")

HEAD = """<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
{csp}<meta name="referrer" content="no-referrer">
<meta name="description" content="CaféHuila: seguimiento de fincas y lotes de café con predicción sensorial exploratoria.">
<title>{titulo} · CaféHuila</title>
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
      <h1>El cuaderno de beneficio de su finca, con la ciencia del panel</h1>
      <p>CaféHuila acompaña a cada caficultor de la cosecha a la taza: registre sus fincas y lotes, siga cada etapa del beneficio y vea el perfil sensorial probable de su café frente a lo que dice la evidencia.</p>
      <div class="row">
        <a class="btn" href="cuenta.html#crear">Crear mi cuenta</a>
        <button class="btn ghost" type="button" id="btn-demo">Probar con datos de Pitalito</button>
      </div>
      <p id="demo-msg" class="muted"></p>
    </div>
    {RAMA}
  </div>
</section>
<main>
  <h2>Qué hace por su finca</h2>
  <div class="features">
    <div class="card"><h3>Una cuenta por caficultor</h3><p>Cada productor tiene su propio espacio, protegido con contraseña y cifrado en el dispositivo. Ahí quedan sus fincas, lotes y notas.</p></div>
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
  <div class="grid-2">
    <div class="card">
      <div class="tabs" role="tablist">
        <button type="button" role="tab" id="tab-ingresar" aria-selected="true" aria-controls="form-ingresar">Ingresar</button>
        <button type="button" role="tab" id="tab-crear" aria-selected="false" aria-controls="form-crear">Crear cuenta</button>
      </div>
      <div id="estado"></div>
      <form id="form-ingresar" class="stack" autocomplete="on" novalidate>
        <div class="field"><label for="in-usuario">Usuario</label><input id="in-usuario" name="username" autocomplete="username" required maxlength="32"></div>
        <div class="field"><label for="in-clave">Contraseña</label><input id="in-clave" name="password" type="password" autocomplete="current-password" required maxlength="128"></div>
        <button class="btn" type="submit">Ingresar</button>
      </form>
      <form id="form-crear" class="stack hidden" autocomplete="on" novalidate>
        <div class="field"><label for="cr-nombre">Nombre del caficultor</label><input id="cr-nombre" autocomplete="name" maxlength="80" required></div>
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
      <p>CaféHuila no envía sus datos a ningún servidor. Su contraseña se transforma con PBKDF2 (310 000 iteraciones) en una clave que cifra sus fincas y lotes con AES-GCM de 256 bits.</p>
      <p>Por eso, si olvida la contraseña, nadie puede recuperar los datos. Guarde un respaldo desde «Cuenta» de vez en cuando.</p>
      <p class="muted">La sesión se cierra sola tras 30 minutos sin actividad.</p>
    </div>
  </div>
</main>
"""),
    'panel': ('Mi panel', 'panel', """
<main>
  <div class="row spread"><h1 id="saludo">Mi panel</h1><div class="row"><a class="btn" href="lote.html#nuevo">Nuevo lote</a><a class="btn ghost" href="fincas.html">Fincas</a></div></div>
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
      <fieldset><legend>Notas</legend><textarea id="l-notas" maxlength="800"></textarea></fieldset>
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
</main>
"""),
    'evidencia': ('Evidencia', 'evidencia', """
<main>
  <h1>Qué tan bien leen los instrumentos a un panel de café</h1>
  <p>Metaanálisis multisensorial del proyecto: 7 estudios con datos para combinar y un mapa de 23 estudios por sentido. En gusto y olfato los instrumentos predicen al panel con r ≈ 0,86–0,88; en vista, tacto y oído casi nunca se comparan contra un panel.</p>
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
      <button class="btn" type="submit">Guardar perfil</button>
    </form>
    <form class="card stack" id="form-clave" novalidate>
      <h2>Cambiar contraseña</h2>
      <div class="field"><label for="c-actual">Contraseña actual</label><input id="c-actual" type="password" autocomplete="current-password" maxlength="128"></div>
      <div class="field"><label for="c-nueva">Nueva contraseña</label><input id="c-nueva" type="password" autocomplete="new-password" maxlength="128"></div>
      <div class="field"><label for="c-nueva2">Repita la nueva</label><input id="c-nueva2" type="password" autocomplete="new-password" maxlength="128"></div>
      <button class="btn" type="submit">Cambiar contraseña</button>
    </form>
    <div class="card stack">
      <h2>Respaldo</h2>
      <p>Descargue sus datos en JSON para guardarlos o llevarlos a otro dispositivo. El archivo no está cifrado: guárdelo en un lugar seguro.</p>
      <div class="row"><button class="btn" type="button" id="btn-respaldo">Descargar respaldo</button><button class="btn ghost" type="button" id="btn-csv">Lotes en CSV</button></div>
      <div class="field"><label for="in-importar">Restaurar desde un respaldo</label><input id="in-importar" type="file" accept="application/json,.json"></div>
    </div>
    <form class="card stack" id="form-borrar" novalidate>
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
        <tr><td data-l="Sentido">Vista</td><td data-l="En Pitalito">UV-Vis a 420 nm</td><td data-l="Estado"><span class="tag ok">Comparado</span></td><td data-l="Sin comparar">Colorimetría, visión artificial</td></tr>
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
        <li><b>NIR + nariz:</b> R = 0,91 en descriptores (Wu 2023).</li>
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
      <h3>Qué falta</h3>
      <p>Medir la absorbancia a 420 nm en más cafés.</p>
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
      </ul>
      <h3>Qué falta</h3>
      <p>Controlar el ruido de la sala en las próximas catas.</p>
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
    <p class="muted">Cuando existan esos datos se podrán cargar en CaféHuila para que sus predicciones dejen de ser exploratorias. Las cifras de la literatura vienen del <a href="evidencia.html">metaanálisis</a>.</p>
  </div>
</main>
"""),
    'acerca': ('Acerca', 'acerca', """
<main>
  <h1>Acerca de CaféHuila</h1>
  <div class="grid-2">
    <div class="card">
      <h2>El proyecto</h2>
      <p>CaféHuila es el prototipo del Proyecto de Desarrollo Profesional «Lengua electrónica, cata participativa y metaanálisis multisensorial: cafés de Pitalito, Huila, frente a la evidencia instrumental» (Universidad de los Andes). Autor: David Felipe González Pérez. Asesores: Diego Pradilla y Juliana Quintana Rojas.</p>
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
      <h2>Seguridad y privacidad</h2>
      <ul>
        <li>Sin servidor: los datos de cada cuenta se guardan solo en el navegador del dispositivo.</li>
        <li>Contraseña → PBKDF2-SHA-256 con 310 000 iteraciones y sal aleatoria → clave AES-GCM de 256 bits que cifra la bóveda de la cuenta.</li>
        <li>La clave de sesión es no extraíble y la sesión vence a los 30 minutos sin actividad.</li>
        <li>Política de seguridad de contenido estricta: solo se ejecutan los scripts del propio sitio, sin librerías ni recursos externos.</li>
        <li>Para sincronizar cuentas entre dispositivos haría falta un servidor (por ejemplo Supabase o Firebase).</li>
      </ul>
    </div>
    <div class="card">
      <h2>Referencias de las recomendaciones</h2>
      <p class="muted">Tomadas de la revisión bibliográfica del proyecto: Pajuelo-Muñoz (2026), de Melo Oliveira (2025), Benedicto (2023), Zakidou (2021), Vezzulli (2023), Barahona (2020), di Donfrancesco y Chambers (2019, Food Research International 116), Avelino et al. (2005, J. Sci. Food Agric. 85), Bravo-Moncayo et al. (2020, Food Quality and Preference 86).</p>
    </div>
  </div>
</main>
"""),
}

ICONO = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#1F5135"/><ellipse cx="13" cy="17" rx="7" ry="9.5" fill="#C0283E"/><ellipse cx="20.5" cy="15" rx="6.5" ry="8.5" fill="#E04B5D"/><path d="M13 8.5C11 14 15 20 13 26.5" stroke="#7A1424" stroke-width="1.5" fill="none"/></svg>"""


def main():
    SALIDA.mkdir(exist_ok=True)
    csp = '' if SIN_CSP else f'<meta http-equiv="Content-Security-Policy" content="{CSP}">\n'
    for nombre, (titulo, script, cuerpo) in PAGINAS.items():
        html = HEAD.format(csp=csp, titulo=titulo) + cuerpo.strip() + '\n' + FOOT.format(script=script)
        (SALIDA / f'{nombre}.html').write_text(html, encoding='utf-8')
    (RAIZ / 'img').mkdir(exist_ok=True)
    (RAIZ / 'img' / 'icono.svg').write_text(ICONO, encoding='utf-8')
    print('páginas:', len(PAGINAS), '→', SALIDA)


if __name__ == '__main__':
    main()
