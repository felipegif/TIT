// ============================================================
// API HIDROLÓGICA — OPEN-METEO FLOOD
// ============================================================

let datosFlood = null;
let _momentoUltimaRespuestaFlood = null;
let _intervaloFlood = null;

// Inicia una única consulta y un único intervalo automático.
function cargarDatosFlood(direccion, minutos) {
  if (_intervaloFlood !== null) {
    clearInterval(_intervaloFlood);
    _intervaloFlood = null;
  }

  actualizarDatosFlood(direccion);

  if (minutos > 0) {
    _intervaloFlood = setInterval(function () {
      actualizarDatosFlood(direccion);
    }, minutos * 60 * 1000);
  }
}

// Actualización manual: no crea otro intervalo.
function actualizarDatosFlood(direccion) {
  fetch(direccion)
    .then(function (respuesta) {
      if (!respuesta.ok) {
        throw new Error("HTTP " + respuesta.status);
      }
      return respuesta.json();
    })
    .then(function (json) {
      if (
        !json.daily ||
        !Array.isArray(json.daily.river_discharge) ||
        json.daily.river_discharge.length === 0
      ) {
        throw new Error("La respuesta no contiene daily.river_discharge");
      }

      datosFlood = json;
      _momentoUltimaRespuestaFlood = Date.now();

      if (typeof registrarEstadoAPI === "function") {
        registrarEstadoAPI("flood", true);
      }
    })
    .catch(function (error) {
      console.error("ERROR API FLOOD:", error);

      if (typeof registrarEstadoAPI === "function") {
        registrarEstadoAPI("flood", false, error.message);
      }
    });
}

function segundosSinDatosFlood() {
  if (_momentoUltimaRespuestaFlood === null) return Infinity;
  return (Date.now() - _momentoUltimaRespuestaFlood) / 1000;
}

// Devuelve la coordenada y elevación resuelta por el propio endpoint Flood
function obtenerCoordenadasFlood() {
  if (!datosFlood) return null;

  let lat = Number(datosFlood.latitude);
  let lon = Number(datosFlood.longitude);
  let elev = Number(datosFlood.elevation);

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

  return {
    lat: lat,
    lon: lon,
    elevacion: Number.isFinite(elev) ? elev : null
  };
}

// Extrae todas las mediciones de caudal disponibles en daily.river_discharge
function obtenerResumenCaudales() {
  if (
    !datosFlood ||
    !datosFlood.daily ||
    !Array.isArray(datosFlood.daily.river_discharge)
  ) {
    return null;
  }

  let raw = datosFlood.daily.river_discharge;
  let fechas = Array.isArray(datosFlood.daily.time) ? datosFlood.daily.time : [];

  let serie = [];
  for (let i = 0; i < raw.length; i++) {
    let val = Number(raw[i]);
    if (raw[i] !== null && Number.isFinite(val)) {
      serie.push({
        fecha: fechas[i] || "Día " + (i + 1),
        caudal: val
      });
    }
  }

  if (serie.length === 0) return null;

  let actual = serie[0].caudal;
  let suma = 0;
  let max = serie[0].caudal;
  let min = serie[0].caudal;

  for (let i = 0; i < serie.length; i++) {
    let v = serie[i].caudal;
    suma += v;
    if (v > max) max = v;
    if (v < min) min = v;
  }

  return {
    actual: actual,
    promedio: suma / serie.length,
    maximo: max,
    minimo: min,
    muestras: serie.length,
    serie: serie
  };
}
