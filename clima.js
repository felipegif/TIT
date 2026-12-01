// ============================================================
// API CLIMA — OPEN-METEO
// ============================================================

let datosClima = null;
let _momentoUltimaRespuestaClima = null;
let _intervaloClima = null;

// Inicia una única consulta y un único intervalo automático.
function cargarDatosClima(direccion, minutos) {
  if (_intervaloClima !== null) {
    clearInterval(_intervaloClima);
    _intervaloClima = null;
  }

  actualizarDatosClima(direccion);

  if (minutos > 0) {
    _intervaloClima = setInterval(function () {
      actualizarDatosClima(direccion);
    }, minutos * 60 * 1000);
  }
}

// Actualización manual: no crea otro intervalo.
function actualizarDatosClima(direccion) {
  fetch(direccion)
    .then(function (respuesta) {
      if (!respuesta.ok) {
        throw new Error("HTTP " + respuesta.status);
      }
      return respuesta.json();
    })
    .then(function (json) {
      if (!json.current) {
        throw new Error("La respuesta no contiene el bloque current");
      }

      datosClima = json;
      _momentoUltimaRespuestaClima = Date.now();

      if (typeof registrarEstadoAPI === "function") {
        registrarEstadoAPI("clima", true);
      }
    })
    .catch(function (error) {
      console.error("ERROR API CLIMA:", error);

      if (typeof registrarEstadoAPI === "function") {
        registrarEstadoAPI("clima", false, error.message);
      }
    });
}

function segundosSinDatosClima() {
  if (_momentoUltimaRespuestaClima === null) return Infinity;
  return (Date.now() - _momentoUltimaRespuestaClima) / 1000;
}
