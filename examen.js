// ============================================================
// OBSERVATORIO AMBIENTAL E HIDROLÓGICO — RÍO MAIPO
// Archivo principal p5.js
// ============================================================

// -------------------- APIS --------------------

let direccionFlood =
  "https://flood-api.open-meteo.com/v1/flood?latitude=-33.6621&longitude=-70.9366&daily=river_discharge&past_days=3&forecast_days=3";

let direccionClima =
  "https://api.open-meteo.com/v1/forecast?latitude=-33.6621&longitude=-70.9366&current=temperature_2m,precipitation,uv_index,wind_speed_10m&timezone=America%2FSantiago";

// -------------------- VARIABLES --------------------

let botonActualizar;
let ultimaActualizacion = "--:--:--";
let estadoConexion = "CONECTANDO";
let datosListos = false;
let ultimoError = false;

let estadoClimaAPI = "pendiente";
let estadoFloodAPI = "pendiente";

// Umbrales demostrativos; no representan umbrales oficiales de emergencia.
const UMBRAL_PRECAUCION = 50;
const UMBRAL_ALERTA = 100;

const C = {
  fondo: "#F7F7F4",
  blanco: "#FFFFFF",
  tinta: "#202321",
  gris: "#777C77",
  grisClaro: "#DCDDD7",
  unidad: "#426B53",
  verde: "#16834A",
  amarillo: "#D99B13",
  rojo: "#D93636",
  azul: "#587F8B",
  mapa: "#D4D9D0"
};

// ============================================================
// ESTADO DE LAS APIS
// ============================================================

function registrarEstadoAPI(tipo, correcto, detalle) {
  if (tipo === "clima") {
    estadoClimaAPI = correcto ? "ok" : "error";
  } else if (tipo === "flood") {
    estadoFloodAPI = correcto ? "ok" : "error";
  }

  ultimoError =
    estadoClimaAPI === "error" || estadoFloodAPI === "error";

  if (estadoClimaAPI === "ok" && estadoFloodAPI === "ok") {
    estadoConexion = "DATOS RECIBIDOS";
    ultimaActualizacion =
      nf(hour(), 2) + ":" + nf(minute(), 2) + ":" + nf(second(), 2);
  } else if (ultimoError) {
    estadoConexion = "ERROR PARCIAL DE CONEXIÓN";
    if (detalle) console.warn("API " + tipo + ": " + detalle);
  } else {
    estadoConexion = "RECIBIENDO DATOS";
  }
}

// ============================================================
// SETUP
// ============================================================

function setup() {
  createCanvas(windowWidth, windowHeight);
    noCursor();
  textFont("Arial");

  botonActualizar = createButton("↻  ACTUALIZAR DATOS");
  botonActualizar.mousePressed(recargarDatos);
  botonActualizar.style("font-family", "Arial, sans-serif");
  botonActualizar.style("font-size", "11px");
  botonActualizar.style("letter-spacing", "0.5px");
  botonActualizar.style("background", "#F7F7F4");
  botonActualizar.style("border", "1px solid #202321");
  botonActualizar.style("padding", "9px 15px");
  botonActualizar.style("cursor", "pointer");
  botonActualizar.style("color", "#202321");

  posicionarBoton();

  // Se crean los intervalos una sola vez.
  cargarDatosFlood(direccionFlood, 30);
  cargarDatosClima(direccionClima, 10);
}

// ============================================================
// DRAW
// ============================================================

function draw() {
  background(C.fondo);

  let margen = 45;
  let info = obtenerDatos();

  dibujarEncabezado(margen, info);

  dibujarEstado(info, margen, 105, width - margen * 2, 88);

  let contenidoY = 207;
  let contenidoH = max(340, height - contenidoY - 34);
  let espacio = 18;
  let anchoTotal = width - margen * 2;
  let anchoMapa = anchoTotal * 0.56;
  let xDerecha = margen + anchoMapa + espacio;
  let anchoDerecha = anchoTotal - anchoMapa - espacio;

  // Mapa topográfico con flujo del cauce a la izquierda
  dibujarPanelMapa(margen, contenidoY, anchoMapa, contenidoH, info);

  // Columna derecha: Caudales destacados arriba y métricas secundarias abajo en segundo plano
  let altoCaudal = contenidoH * 0.62;
  let altoSecundario = contenidoH - altoCaudal - 14;

  dibujarPanelCaudales(xDerecha, contenidoY, anchoDerecha, altoCaudal, info);
  dibujarIndicadoresSecundarios(
    info,
    xDerecha,
    contenidoY + altoCaudal + 14,
    anchoDerecha,
    altoSecundario
  );

  dibujarPie(margen);

 dibujarLineaDecorativa();
   dibujarGotas();
     dibujarCursorVerde();
}
function dibujarLineaDecorativa() {
  push();
  stroke(C.unidad);
  strokeWeight(2);
  line(45, height - 26, 105, height - 26);
  pop();
}
function dibujarGotas() {
  push();
  noStroke();
    fill(88, 127, 139, 140);
  for (let i = 0; i < 15; i++) {
    let gx = (i * 97) % width;
    let gy = (frameCount * 0.6 + i * 53) % height;
    ellipse(gx, gy, 2, 5);
  }
  pop();
}
function dibujarCursorVerde() {
  push();
  noStroke();
  fill(22, 131, 74, 35);
  circle(mouseX, mouseY, 26);
  fill(22, 131, 74, 150);
  circle(mouseX, mouseY, 8);
  pop();
}
// ============================================================
// OBTENER Y VALIDAR DATOS
// ============================================================

function obtenerDatos() {
  let clima = typeof datosClima !== "undefined" ? datosClima : null;
  let flood = typeof datosFlood !== "undefined" ? datosFlood : null;

  if (!clima || !clima.current || !flood || !flood.daily) {
    datosListos = false;
    return null;
  }

  let c = clima.current;
  let caudalArray = flood.daily.river_discharge;

  if (!caudalArray || caudalArray.length === 0 || caudalArray[0] === null) {
    datosListos = false;
    return null;
  }

  let resumen =
    typeof obtenerResumenCaudales === "function"
      ? obtenerResumenCaudales()
      : null;

  let coordsFlood =
    typeof obtenerCoordenadasFlood === "function"
      ? obtenerCoordenadasFlood()
      : null;

  let resultado = {
    temperatura: Number(c.temperature_2m),
    precipitacion: Number(c.precipitation),
    uv: Number(c.uv_index),
    viento: Number(c.wind_speed_10m),
    caudal: Number(caudalArray[0]),
    caudalPromedio: resumen ? resumen.promedio : Number(caudalArray[0]),
    caudalMaximo: resumen ? resumen.maximo : Number(caudalArray[0]),
    caudalMinimo: resumen ? resumen.minimo : Number(caudalArray[0]),
    caudalMuestras: resumen ? resumen.muestras : 1,
    caudalSerie: resumen ? resumen.serie : [],
    latFlood: coordsFlood ? coordsFlood.lat : Number(flood.latitude),
    lonFlood: coordsFlood ? coordsFlood.lon : Number(flood.longitude),
    elevFlood:
      coordsFlood && Number.isFinite(coordsFlood.elevacion)
        ? coordsFlood.elevacion
        : Number.isFinite(Number(flood.elevation))
          ? Number(flood.elevation)
          : null
  };

  for (let clave of [
    "temperatura",
    "precipitacion",
    "uv",
    "viento",
    "caudal",
    "caudalPromedio",
    "caudalMaximo",
    "caudalMinimo"
  ]) {
    if (!Number.isFinite(resultado[clave])) {
      datosListos = false;
      return null;
    }
  }

  datosListos = true;
  return resultado;
}

// ============================================================
// ENCABEZADO
// ============================================================

function dibujarEncabezado(m, info) {
  noStroke();
  fill(C.tinta);
  textAlign(LEFT, BASELINE);
  textStyle(BOLD);
  textSize(20);
  text("OBSERVATORIO AMBIENTAL E HIDROLÓGICO", m, 38);

  textSize(13);
  textStyle(BOLD);
  text("RÍO MAIPO", m, 59);

  let textoCoords =
    info && Number.isFinite(info.latFlood) && Number.isFinite(info.lonFlood)
      ? info.latFlood.toFixed(4) +
        "°, " +
        info.lonFlood.toFixed(4) +
        "° (FLOOD)" +
        (Number.isFinite(info.elevFlood) ? " · Cota celda: " + round(info.elevFlood) + " msnm" : "") +
        "  /  33°39'43.7\"S 70°56'11.8\"W"
      : "33°39'43.7\"S 70°56'11.8\"W  /  RÍO MAIPO";

  fill(C.gris);
  textSize(10);
  textStyle(NORMAL);
  text(textoCoords, m, 80);

  let colorConexion = datosListos
    ? C.verde
    : ultimoError
      ? C.rojo
      : C.amarillo;

  let xEstado = width - 455;
  fill(colorConexion);
  noStroke();
  circle(xEstado, 35, 9);

  fill(colorConexion);
  textSize(10);
  textStyle(BOLD);
  textAlign(LEFT, CENTER);
  text(estadoConexion, xEstado + 13, 35);

  fill(C.gris);
  textSize(9);
  textStyle(NORMAL);
  textAlign(RIGHT, CENTER);
  text("ÚLTIMA ACTUALIZACIÓN  " + ultimaActualizacion, width - 265, 55);

  stroke(C.grisClaro);
  strokeWeight(0.8);
  line(m, 95, width - m, 95);

  textAlign(LEFT, BASELINE);
}

// ============================================================
// EVALUACIÓN DE CAUDAL
// ============================================================

function evaluarRiesgo(caudal) {
  if (caudal < UMBRAL_PRECAUCION) {
    return {
      nivel: "NORMAL",
      titulo: "CONDICIONES DENTRO DEL UMBRAL",
      descripcion: "Caudal bajo los umbrales configurados.",
      color: C.verde
    };
  }

  if (caudal < UMBRAL_ALERTA) {
    return {
      nivel: "PRECAUCIÓN",
      titulo: "MONITOREO REFORZADO",
      descripcion: "Caudal elevado. Se recomienda seguir su evolución.",
      color: C.amarillo
    };
  }

  return {
    nivel: "ALERTA",
    titulo: "CAUDAL SOBRE UMBRAL CRÍTICO",
    descripcion: "Consultar información oficial y seguir instrucciones.",
    color: C.rojo
  };
}

// ============================================================
// PANEL DE ESTADO
// ============================================================

function dibujarEstado(info, x, y, w, h) {
  noStroke();
  fill(C.blanco);
  rect(x, y, w, h, 5);

  if (!info) {
    fill(ultimoError ? C.rojo : C.amarillo);
    rect(x, y, 5, h, 3);

    fill(C.tinta);
    textStyle(BOLD);
    textSize(15);
    text(
      ultimoError
        ? "NO SE PUDIERON RECIBIR TODOS LOS DATOS"
        : "CARGANDO INFORMACIÓN HIDROLÓGICA",
      x + 25,
      y + 38
    );

    fill(C.gris);
    textStyle(NORMAL);
    textSize(11);
    text("Revisa la conexión o espera la respuesta de las APIs.", x + 25, y + 62);
    return;
  }

  let riesgo = evaluarRiesgo(info.caudal);
  fill(riesgo.color);
  rect(x, y, 6, h, 3);

  fill(C.gris);
  textSize(10);
  textStyle(BOLD);
  text("ESTADO HIDROLÓGICO ACTUAL", x + 25, y + 22);

  fill(riesgo.color);
  textSize(22);
  text(riesgo.nivel, x + 25, y + 50);

  fill(C.gris);
  textSize(10);
  textStyle(NORMAL);
  text(riesgo.descripcion, x + 25, y + 71);

  stroke(C.grisClaro);
  line(x + w * 0.68, y + 14, x + w * 0.68, y + h - 14);
  noStroke();

  fill(C.gris);
  textSize(10);
  text("CAUDAL REGISTRADO", x + w * 0.72, y + 24);

  fill(C.tinta);
  textSize(25);
  textStyle(BOLD);
  text(formatear(info.caudal), x + w * 0.72, y + 54);

  fill(C.unidad);
  textSize(10);
  textStyle(BOLD);
  text("m³/s · Valor diario", x + w * 0.72, y + 74);
}

// ============================================================
// PANEL DEL MAPA TOPOGRÁFICO + FLUJO DEL CAUCE
// ============================================================

function dibujarPanelMapa(x, y, w, h, info) {
  fill(C.blanco);
  noStroke();
  rect(x, y, w, h, 5);

  fill(C.tinta);
  textSize(13);
  textStyle(BOLD);
  text("01 / TOPOGRAFÍA Y FLUJO DE LA CUENCA", x + 20, y + 27);

  fill(C.gris);
  textSize(10);
  textStyle(BOLD);
  text("CARTA TOPOGRÁFICA · RÍO MAIPO", x + 20, y + 45);

  let zonaX = x + 20;
  let zonaY = y + 62;
  let zonaW = w - 40;
  let zonaH = h - 104;

  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.rect(zonaX, zonaY, zonaW, zonaH);
  drawingContext.clip();

  fill("#EFF2EC");
  noStroke();
  rect(zonaX, zonaY, zonaW, zonaH);

  let caudal = info ? info.caudal : 0;
  let maxCaudal = info ? info.caudalMaximo : 0;
  let riesgo = info ? evaluarRiesgo(caudal) : { color: C.verde };

  // Cotas ajustadas a un esquema de cuenca hacia valle/Talagante
  let cotaAlta = 1800;
  let cotaMedia = 750;
  let cotaValle = 280;

  dibujarRelieveTopografico(zonaX, zonaY, zonaW, zonaH, cotaValle, cotaAlta);

  let mx = zonaX + zonaW * 0.53;
  let my = zonaY + zonaH * 0.49;

  // Ancho del cauce proporcional al caudal real (sin inflar si es 0)
  let caudalRef = max(caudal, maxCaudal);
  let factorCaudal = constrain(map(caudalRef, 0, 120, 0.72, 1.85), 0.72, 1.85);
  let poligonoCauce = obtenerPoligonoCauce(mx, my, zonaW, zonaH, factorCaudal);

  dibujarRioAchurado(poligonoCauce, riesgo.color);
  dibujarFlujoCauce(mx, my, zonaW, zonaH, caudal, riesgo.color);

  // Cotas ubicadas sin pisar el cauce ni los nombres de sector
  noStroke();
  fill(C.gris);
  textSize(8);
  textStyle(NORMAL);
  text(cotaAlta + " msnm · SECTOR ALTO", zonaX + zonaW * 0.56, zonaY + zonaH * 0.12);
  text(cotaMedia + " msnm · LOMERÍO", zonaX + zonaW * 0.43, zonaY + zonaH * 0.30);
  text(cotaValle + " msnm · VALLE", zonaX + zonaW * 0.05, zonaY + zonaH * 0.90);

  fill(C.tinta);
  textStyle(BOLD);
  textSize(11);
  text("CUENCA MAIPO", zonaX + zonaW * 0.06, zonaY + zonaH * 0.44);
  text("TALAGANTE", zonaX + zonaW * 0.73, zonaY + zonaH * 0.76);

  // Lectura interactiva de cota estimada al pasar el cursor sobre el mapa
  if (
    mouseX >= zonaX &&
    mouseX <= zonaX + zonaW &&
    mouseY >= zonaY &&
    mouseY <= zonaY + zonaH
  ) {
    let gradX = constrain((mouseX - zonaX) / zonaW, 0, 1);
    let gradY = constrain(1 - (mouseY - zonaY) / zonaH, 0, 1);
    let pesoAltura = constrain(gradX * 0.65 + gradY * 0.35, 0, 1);
    let cotaCursor = lerp(cotaValle, cotaAlta, pesoAltura);

    noStroke();
    fill(255, 255, 255, 225);
    rect(zonaX + 10, zonaY + 10, 152, 22, 4);
    fill(C.tinta);
    textSize(9);
    textStyle(BOLD);
    text("Cota aprox.: " + round(cotaCursor) + " msnm", zonaX + 18, zonaY + 24);
  }

  drawingContext.restore();

  // Leyenda, fuera del área recortada.
  let leyendaY = y + h - 20;
  noStroke();
  fill(C.gris);
  circle(x + 23, leyendaY - 3, 7);
  textSize(9);
  textStyle(NORMAL);
  text("Curvas de nivel", x + 35, leyendaY);

  fill(C.azul);
  rect(x + 145, leyendaY - 9, 18, 9);
  fill(C.gris);
  text("Flujo descendente", x + 172, leyendaY);

  textAlign(RIGHT);
  text("CARTA TOPOGRÁFICA", x + w - 18, leyendaY);
  textAlign(LEFT);
}

// ============================================================
// RELIEVE TOPOGRÁFICO (CURVAS DE NIVEL)
// ============================================================

function dibujarRelieveTopografico(zx, zy, zw, zh, cotaMin, cotaMax) {
  push();

  // Gradiente suave hacia la zona de mayor cota (arriba-derecha)
  for (let s = 5; s >= 1; s--) {
    noStroke();
    fill(128, 148, 132, 12 * s);
    ellipse(
      zx + zw * 0.86,
      zy + zh * 0.14,
      zw * 0.22 * s,
      zh * 0.22 * s
    );
  }

  let lineas = 8;
  for (let l = 0; l < lineas; l++) {
    let baseY = zy + (zh / (lineas + 1)) * (l + 1);
    let cotaLinea = round(lerp(cotaMax, cotaMin, l / (lineas - 1)));

    noFill();
    stroke(125, 138, 126, l % 2 === 0 ? 115 : 65);
    strokeWeight(l % 2 === 0 ? 1.0 : 0.65);

    beginShape();
    for (let px = zx - 10; px <= zx + zw + 10; px += 18) {
      let nx = (px - zx) * 0.008;
      let ny = l * 0.55;
      let gradiente = -((px - zx) / zw) * zh * 0.12;
      let ond = map(noise(nx, ny), 0, 1, -10, 10);
      vertex(px, baseY + gradiente + ond);
    }
    endShape();

    // Etiqueta sutil en el borde derecho para curvas principales
    if (l % 2 === 0 && l < lineas - 1) {
      noStroke();
      fill(120, 132, 121, 175);
      textSize(7);
      textStyle(NORMAL);
      textAlign(RIGHT, BASELINE);
      text(cotaLinea + " m", zx + zw - 6, baseY - zh * 0.10 - 3);
      textAlign(LEFT, BASELINE);
    }
  }
  pop();
}

// ============================================================
// CAUCE Y FLUJO DIRECCIONAL
// ============================================================

function obtenerPoligonoCauce(cx, cy, w, h, factorCaudal = 1) {
  let anchoBanda = 0.035 * factorCaudal;
  return [
    [cx + w * 0.27, cy - h * 0.38],
    [cx + w * 0.16, cy - h * 0.10],
    [cx + w * 0.07, cy + h * 0.10],
    [cx - w * 0.02, cy + h * 0.19],
    [cx - w * 0.27, cy + h * 0.29],
    [cx - w * 0.39, cy + h * 0.35],
    [cx - w * (0.34 - anchoBanda * 0.4), cy + h * (0.40 + anchoBanda * 0.5)],
    [cx - w * 0.15, cy + h * (0.32 + anchoBanda * 0.5)],
    [cx + w * 0.03, cy + h * (0.19 + anchoBanda * 0.4)],
    [cx + w * 0.13, cy + h * 0.02],
    [cx + w * 0.22, cy - h * 0.25],
    [cx + w * (0.33 + anchoBanda * 0.3), cy - h * 0.38]
  ];
}

function dibujarRioAchurado(puntos, colorRiesgo) {
  push();

  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.moveTo(puntos[0][0], puntos[0][1]);

  for (let i = 1; i < puntos.length; i++) {
    drawingContext.lineTo(puntos[i][0], puntos[i][1]);
  }

  drawingContext.closePath();
  drawingContext.clip();

  fill(88, 127, 139, 55);
  noStroke();
  rect(0, 0, width, height);

  stroke(C.azul);
  strokeWeight(0.9);
  for (let d = -height; d < width + height; d += 6) {
    line(d, 0, d - height * 0.7, height);
  }
  drawingContext.restore();

  noFill();
  stroke(colorRiesgo || C.tinta);
  strokeWeight(1.2);
  beginShape();
  for (let p of puntos) vertex(p[0], p[1]);
  endShape(CLOSE);

  pop();
}

function dibujarFlujoCauce(cx, cy, w, h, caudal, colorRiesgo) {
  push();

  // Eje del cauce de mayor a menor cota (arriba-derecha hacia abajo-izquierda)
  let eje = [
    [cx + w * 0.30, cy - h * 0.38],
    [cx + w * 0.19, cy - h * 0.10],
    [cx + w * 0.10, cy + h * 0.10],
    [cx + w * 0.005, cy + h * 0.19],
    [cx - w * 0.21, cy + h * 0.305],
    [cx - w * 0.365, cy + h * 0.375]
  ];

  // Velocidad y tamaño de marcas proporcionales al caudal real
  let caudalPositivo = max(0, Number(caudal) || 0);
  let velocidad = caudalPositivo <= 0.05
    ? 0.0008
    : map(constrain(caudalPositivo, 0.05, 150), 0.05, 150, 0.003, 0.02);

  let escalaMarca = caudalPositivo <= 0.05
    ? 0.75
    : map(constrain(caudalPositivo, 0.05, 150), 0.05, 150, 0.9, 1.5);

  let numPulsos = caudalPositivo <= 0.05 ? 5 : 7;
  let colorMarca = caudalPositivo <= 0.05 ? C.azul : (colorRiesgo || C.azul);

  stroke(colorMarca);
  strokeWeight(1.5);
  fill(colorMarca);

  for (let p = 0; p < numPulsos; p++) {
    let t = (frameCount * velocidad + p / numPulsos) % 1;
    let totalTramos = eje.length - 1;
    let posFloat = t * totalTramos;
    let idx = min(floor(posFloat), totalTramos - 1);
    let frac = posFloat - idx;

    let x1 = eje[idx][0];
    let y1 = eje[idx][1];
    let x2 = eje[idx + 1][0];
    let y2 = eje[idx + 1][1];

    let px = lerp(x1, x2, frac);
    let py = lerp(y1, y2, frac);

    let ang = atan2(y2 - y1, x2 - x1);
    push();
    translate(px, py);
    rotate(ang);
    scale(escalaMarca);
    triangle(4.5, 0, -3.5, -2.6, -3.5, 2.6);
    pop();
  }

  pop();
}

// ============================================================
// PANEL PRINCIPAL DE CAUDALES (DERECHA SUPERIOR)
// ============================================================

function dibujarPanelCaudales(x, y, w, h, info) {
  let acento = info ? evaluarRiesgo(info.caudal).color : C.unidad;

  fill(C.blanco);
  noStroke();
  rect(x, y, w, h, 5);

  fill(acento);
  rect(x, y, 5, h, 3);

  fill(C.tinta);
  textSize(13);
  textStyle(BOLD);
  text("02 / MEDICIONES DE CAUDAL", x + 20, y + 26);

  fill(C.unidad);
  textSize(10);
  textStyle(BOLD);
  text("PRIORIDAD HIDROLÓGICA · OPEN-METEO FLOOD", x + 20, y + 43);

  if (!info) {
    fill(C.gris);
    textSize(11);
    textStyle(NORMAL);
    text("Esperando mediciones de caudal...", x + 20, y + 85);
    return;
  }

  fill(C.gris);
  textSize(9);
  textStyle(BOLD);
  textAlign(LEFT, BASELINE);
  text("CAUDAL DIARIO ACTUAL", x + 20, y + 66);

  let textoCaudal = formatear(info.caudal);
  fill(C.tinta);
  textSize(28);
  textStyle(BOLD);
  text(textoCaudal, x + 20, y + 96);

  let anchoTextoCaudal = textWidth(textoCaudal);
  fill(C.unidad);
  textSize(11);
  textStyle(BOLD);
  text("m³/s", x + 20 + anchoTextoCaudal + 14, y + 96);

  let metricasCaudal = [
    ["PROMEDIO", formatear(info.caudalPromedio) + " m³/s"],
    ["MÁXIMO", formatear(info.caudalMaximo) + " m³/s"],
    ["MÍNIMO", formatear(info.caudalMinimo) + " m³/s"],
    ["REGISTROS", info.caudalMuestras + " días"]
  ];

  let gridY = y + 110;
  let gap = 8;
  let cols = 2;
  let celdaW = (w - 40 - gap * (cols - 1)) / cols;
  let celdaH = 38;

  for (let i = 0; i < metricasCaudal.length; i++) {
    let col = i % cols;
    let fila = floor(i / cols);
    let cx = x + 20 + col * (celdaW + gap);
    let cy = gridY + fila * (celdaH + gap);

    fill("#F3F6F4");
    noStroke();
    rect(cx, cy, celdaW, celdaH, 4);

    fill(C.gris);
    textSize(8);
    textStyle(BOLD);
    text(metricasCaudal[i][0], cx + 10, cy + 13);

    fill(C.tinta);
    textSize(11);
    textStyle(BOLD);
    text(metricasCaudal[i][1], cx + 10, cy + 29);
  }

  let serie = info.caudalSerie || [];
  let chartY = gridY + celdaH * 2 + gap * 2 + 12;
  let chartH = max(36, y + h - chartY - 14);
  let chartW = w - 40;

  if (serie.length > 0 && chartH >= 32) {
    fill(C.gris);
    textSize(8);
    textStyle(BOLD);
    text("SERIE DIARIA DISPONIBLE (m³/s)", x + 20, chartY);

    let areaTop = chartY + 8;
    let areaH = max(20, chartH - 12);
    let escalaMax = max(info.caudalMaximo, 1);

    stroke(C.grisClaro);
    strokeWeight(0.8);
    line(x + 20, areaTop + areaH, x + 20 + chartW, areaTop + areaH);

    noFill();
    stroke(acento);
    strokeWeight(1.8);
    beginShape();
    for (let i = 0; i < serie.length; i++) {
      let px =
        serie.length === 1
          ? x + 20 + chartW * 0.5
          : x + 20 + (i / (serie.length - 1)) * chartW;
      let valReal = max(0, serie[i].caudal);
      let norm = constrain(valReal / escalaMax, 0, 1);
      let py = areaTop + areaH - 3 - norm * (areaH - 8);
      vertex(px, py);
    }
    endShape();

    for (let i = 0; i < serie.length; i++) {
      let px =
        serie.length === 1
          ? x + 20 + chartW * 0.5
          : x + 20 + (i / (serie.length - 1)) * chartW;
      let valReal = max(0, serie[i].caudal);
      let norm = constrain(valReal / escalaMax, 0, 1);
      let py = areaTop + areaH - 3 - norm * (areaH - 8);

      fill(i === 0 ? C.tinta : acento);
      noStroke();
      circle(px, py, i === 0 ? 6 : 4);
    }
  }
}

// ============================================================
// MÉTRICAS AMBIENTALES EN SEGUNDO PLANO (DERECHA INFERIOR)
// ============================================================

function dibujarIndicadoresSecundarios(info, x, y, w, h) {
  fill("#F2F2EE");
  stroke(C.grisClaro);
  strokeWeight(0.8);
  rect(x, y, w, h, 5);

  noStroke();
  fill(C.gris);
  textSize(9);
  textStyle(BOLD);
  text("VARIABLES AMBIENTALES · SEGUNDO PLANO", x + 16, y + 18);

  let items = [
    ["TEMP.", info ? formatear(info.temperatura) + " °C" : "--"],
    ["LLUVIA", info ? formatear(info.precipitacion) + " mm" : "--"],
    ["UV", info ? formatear(info.uv) : "--"],
    ["VIENTO", info ? formatear(info.viento) + " km/h" : "--"]
  ];

  let gap = 8;
  let itemW = (w - 32 - gap * (items.length - 1)) / items.length;
  let itemH = max(34, h - 30);
  let itemY = y + 24;

  for (let i = 0; i < items.length; i++) {
    let ix = x + 16 + i * (itemW + gap);

    fill(C.blanco);
    noStroke();
    rect(ix, itemY, itemW, itemH, 4);

    fill("#8E938E");
    textSize(8);
    textStyle(BOLD);
    text(items[i][0], ix + 8, itemY + 13);

    fill("#555A56");
    textSize(10);
    textStyle(NORMAL);
    text(items[i][1], ix + 8, itemY + min(27, itemH - 7));
  }
}

// ============================================================
// FORMATO DE NÚMEROS
// ============================================================

function formatear(valor) {
  if (valor === null || valor === undefined || !Number.isFinite(Number(valor))) {
    return "--";
  }
  return Number(valor).toFixed(1);
}

// ============================================================
// PIE DE PÁGINA
// ============================================================

function dibujarPie(m) {
  let y = height - 12;
  noStroke();
  fill(C.gris);
  textSize(8);
  textStyle(NORMAL);
  textAlign(LEFT, BASELINE);
  text("FUENTE: OPEN-METEO · REPRESENTACIÓN INFORMATIVA", m, y);
  textAlign(RIGHT, BASELINE);
  text("RÍO MAIPO · MONITOREO AMBIENTAL", width - m, y);
  textAlign(LEFT, BASELINE);
}

// ============================================================
// ACTUALIZACIÓN MANUAL
// ============================================================

function recargarDatos() {
  estadoConexion = "ACTUALIZANDO";
  ultimoError = false;
  estadoClimaAPI = "pendiente";
  estadoFloodAPI = "pendiente";

  // Reutiliza las funciones de consulta; no reinicia intervalos.
  actualizarDatosFlood(direccionFlood);
  actualizarDatosClima(direccionClima);
}

// ============================================================
// BOTÓN Y RESPONSIVE
// ============================================================

function posicionarBoton() {
  if (botonActualizar) {
    botonActualizar.position(windowWidth - 245, 27);
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  posicionarBoton();
}

// ============================================================
// FIN
// ============================================================
