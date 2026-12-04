// Vistas internas del contenedor de juego
const vistaPortada = document.getElementById('vista-portada');
const vistaModos = document.getElementById('vista-modos');
const vistaTablero = document.getElementById('vista-tablero');

const btnComenzar = document.getElementById('btn-comenzar');
const btnVolverPortada = document.getElementById('btn-volver-portada');
const botonesModo = document.querySelectorAll('.tarjeta-modo');

const bloqueCodigo = document.getElementById('bloque-codigo');
const inputCodigoSala = document.getElementById('input-codigo-sala');
const btnLimpiarCodigo = document.getElementById('btn-limpiar-codigo');
const textoEstadoSala = document.getElementById('texto-estado-sala');
const btnEntrarRemoto = document.getElementById('btn-entrar-remoto');

const etiquetaModo = document.getElementById('etiqueta-modo');
const etiquetaTurno = document.getElementById('etiqueta-turno');
const barraCodigoActivo = document.getElementById('barra-codigo-activo');
const codigoMostrado = document.getElementById('codigo-mostrado');
const btnCopiarCodigo = document.getElementById('btn-copiar-codigo');

const casillas = document.querySelectorAll('.casilla');
const mensajeJuego = document.getElementById('mensaje-juego');
const btnReiniciar = document.getElementById('btn-reiniciar');
const btnCambiarModo = document.getElementById('btn-cambiar-modo');
const btnPantallaCompleta = document.getElementById('btn-pantalla-completa');
const visorJuego = document.getElementById('contenedor-juego');

let modoActual = 'pc'; // 'pc', 'local', 'remoto'
let tablero = ['', '', '', '', '', '', '', '', ''];
let turno = 'X';
let activo = true;

// Variables multijugador
let peer = null;
let conn = null;
let canalLocal = null;
let miFicha = 'X';
let salaConectada = false;

const lineasGanadoras = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6]
];

function mostrarVista(vista) {
  vistaPortada.classList.add('oculto');
  vistaModos.classList.add('oculto');
  vistaTablero.classList.add('oculto');
  vista.classList.remove('oculto');
}

function normalizarCodigo(codigo) {
  return codigo.trim().replace(/\s+/g, '');
}

function crearCanalLocal(nombreSala) {
  if (canalLocal) {
    canalLocal.close();
    canalLocal = null;
  }
  if (!nombreSala || typeof BroadcastChannel === 'undefined') return;
  if (!window.location.protocol.startsWith('http')) return;

  canalLocal = new BroadcastChannel(`ttt-arena-${nombreSala}`);
  canalLocal.onmessage = (event) => {
    const datos = event.data;
    if (!datos || !datos.tipo) return;
    if (datos.tipo === 'conexion-lista') {
      salaConectada = true;
      mensajeJuego.textContent = '¡Conectado! Turno de X.';
      etiquetaTurno.textContent = `Turno: ${turno}`;
    } else if (datos.tipo === 'jugada') {
      salaConectada = true;
      marcarCasilla(datos.index, datos.ficha, false);
    } else if (datos.tipo === 'reiniciar') {
      reiniciarTablero(false);
    }
  };
}

function enviarDatoRed(payload) {
  if (canalLocal && window.location.protocol.startsWith('http')) {
    canalLocal.postMessage(payload);
  }
  if (conn && conn.open) {
    conn.send(payload);
  }
}

btnComenzar.addEventListener('click', () => {
  bloqueCodigo.classList.add('oculto');
  mostrarVista(vistaModos);
});

btnVolverPortada.addEventListener('click', () => {
  cerrarRed();
  mostrarVista(vistaPortada);
});

botonesModo.forEach((btn) => {
  btn.addEventListener('click', () => {
    const modo = btn.dataset.modo;
    modoActual = modo;

    if (modo === 'pc') {
      cerrarRed();
      barraCodigoActivo.classList.add('oculto');
      etiquetaModo.textContent = 'Modo: 1 Jugador vs IA';
      reiniciarTablero(false);
      mostrarVista(vistaTablero);
    } else if (modo === 'local') {
      cerrarRed();
      barraCodigoActivo.classList.add('oculto');
      etiquetaModo.textContent = 'Modo: 2 Jugadores (Local)';
      reiniciarTablero(false);
      mostrarVista(vistaTablero);
    } else if (modo === 'remoto') {
      bloqueCodigo.classList.remove('oculto');
      textoEstadoSala.textContent = 'Pulsa "Entrar al tablero" vacío para crear tu sala, o pega un código.';
    }
  });
});

btnLimpiarCodigo.addEventListener('click', () => {
  inputCodigoSala.value = '';
  textoEstadoSala.textContent = 'Campo limpio. Pulsa "Entrar al tablero" para generar sala nueva.';
});

btnEntrarRemoto.addEventListener('click', () => {
  const codigo = normalizarCodigo(inputCodigoSala.value);
  iniciarMultijugador(codigo);
});

btnCopiarCodigo.addEventListener('click', async () => {
  const texto = codigoMostrado.textContent;
  if (!texto || texto === '---') return;
  try {
    await navigator.clipboard.writeText(texto);
    btnCopiarCodigo.textContent = '¡Copiado!';
    setTimeout(() => (btnCopiarCodigo.textContent = 'Copiar'), 1500);
  } catch {
    btnCopiarCodigo.textContent = 'Listo';
    setTimeout(() => (btnCopiarCodigo.textContent = 'Copiar'), 1500);
  }
});

function iniciarMultijugador(codigoDestino) {
  cerrarRed();
  reiniciarTablero(false);

  const configPeer = {
    config: {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
      ]
    }
  };

  if (!codigoDestino) {
    miFicha = 'X';
    salaConectada = false;

    if (typeof Peer === 'undefined') {
      textoEstadoSala.textContent = 'No se cargó PeerJS. Revisa tu conexión a internet.';
      return;
    }

    textoEstadoSala.textContent = 'Generando código de sala...';
    peer = new Peer(undefined, configPeer);

    peer.on('open', (id) => {
      crearCanalLocal(id);
      etiquetaModo.textContent = 'En línea: Tú eres X';
      barraCodigoActivo.classList.remove('oculto');
      codigoMostrado.textContent = id;
      mensajeJuego.textContent = 'Comparte el código y espera al jugador O...';
      mostrarVista(vistaTablero);
    });

    peer.on('connection', (conexionEntrante) => {
      conn = conexionEntrante;
      enlazarEventosConexion();
    });

    peer.on('error', () => {
      textoEstadoSala.textContent = 'No se pudo iniciar la sala remota. Usa un servidor http/https.';
    });
  } else {
    miFicha = 'O';
    salaConectada = false;
    crearCanalLocal(codigoDestino);

    etiquetaModo.textContent = 'En línea: Tú eres O';
    barraCodigoActivo.classList.add('oculto');
    mensajeJuego.textContent = 'Conectando con la sala...';
    mostrarVista(vistaTablero);

    if (canalLocal && window.location.protocol.startsWith('http')) {
      canalLocal.postMessage({ tipo: 'conexion-lista' });
    }

    if (typeof Peer !== 'undefined') {
      peer = new Peer(undefined, configPeer);
      peer.on('open', () => {
        conn = peer.connect(codigoDestino, { reliable: true });
        enlazarEventosConexion();
      });
      peer.on('error', () => {
        if (!salaConectada) {
          mensajeJuego.textContent = 'Esperando enlace P2P... (verifica el código si es otro dispositivo)';
        }
      });
    }
  }
}

function enlazarEventosConexion() {
  if (!conn) return;

  conn.on('open', () => {
    salaConectada = true;
    mensajeJuego.textContent = '¡Conectado! Turno de X.';
    if (canalLocal && window.location.protocol.startsWith('http')) {
      canalLocal.postMessage({ tipo: 'conexion-lista' });
    }
  });

  conn.on('data', (datos) => {
    if (!datos || !datos.tipo) return;
    if (datos.tipo === 'conexion-lista') {
      salaConectada = true;
      mensajeJuego.textContent = '¡Conectado! Turno de X.';
    } else if (datos.tipo === 'jugada') {
      salaConectada = true;
      marcarCasilla(datos.index, datos.ficha, false);
    } else if (datos.tipo === 'reiniciar') {
      reiniciarTablero(false);
    }
  });

  conn.on('close', () => {
    mensajeJuego.textContent = 'El otro jugador se desconectó.';
  });
}

function cerrarRed() {
  if (canalLocal) {
    canalLocal.close();
    canalLocal = null;
  }
  if (conn) {
    conn.close();
    conn = null;
  }
  if (peer) {
    peer.destroy();
    peer = null;
  }
  salaConectada = false;
}

casillas.forEach((casilla) => {
  casilla.addEventListener('click', () => {
    const index = Number(casilla.dataset.index);
    if (!activo || tablero[index] !== '') return;

    if (modoActual === 'pc') {
      if (turno !== 'X') return;
      marcarCasilla(index, 'X', false);
      if (activo && turno === 'O') {
        setTimeout(jugadaIA, 380);
      }
    } else if (modoActual === 'local') {
      marcarCasilla(index, turno, false);
    } else if (modoActual === 'remoto') {
      if (!salaConectada) {
        mensajeJuego.textContent = 'Espera a que se conecte el otro jugador.';
        return;
      }
      if (turno !== miFicha) {
        mensajeJuego.textContent = `Es el turno de ${turno}.`;
        return;
      }
      marcarCasilla(index, miFicha, true);
    }
  });
});

function marcarCasilla(index, ficha, enviar) {
  tablero[index] = ficha;
  const celda = casillas[index];
  celda.textContent = ficha;
  celda.classList.add(ficha.toLowerCase());
  celda.disabled = true;

  if (enviar && modoActual === 'remoto') {
    enviarDatoRed({ tipo: 'jugada', index, ficha });
  }

  if (hayGanador(ficha)) {
    activo = false;
    mensajeJuego.textContent = `¡Ganó ${ficha}!`;
    etiquetaTurno.textContent = 'Fin de partida';
    casillas.forEach((c) => (c.disabled = true));
    return;
  }

  if (!tablero.includes('')) {
    activo = false;
    mensajeJuego.textContent = '¡Empate!';
    etiquetaTurno.textContent = 'Fin de partida';
    return;
  }

  turno = turno === 'X' ? 'O' : 'X';
  etiquetaTurno.textContent = `Turno: ${turno}`;
}

function jugadaIA() {
  if (!activo) return;
  let idx = buscarLinea('O') ?? buscarLinea('X') ?? (tablero[4] === '' ? 4 : null);

  if (idx === null) {
    const libres = tablero.map((v, i) => (v === '' ? i : null)).filter((v) => v !== null);
    idx = libres[Math.floor(Math.random() * libres.length)];
  }
  marcarCasilla(idx, 'O', false);
}

function buscarLinea(ficha) {
  for (const [a, b, c] of lineasGanadoras) {
    const vals = [tablero[a], tablero[b], tablero[c]];
    if (vals.filter((v) => v === ficha).length === 2 && vals.includes('')) {
      if (tablero[a] === '') return a;
      if (tablero[b] === '') return b;
      if (tablero[c] === '') return c;
    }
  }
  return null;
}

function hayGanador(ficha) {
  return lineasGanadoras.some(([a, b, c]) =>
    tablero[a] === ficha && tablero[b] === ficha && tablero[c] === ficha
  );
}

function reiniciarTablero(enviar = true) {
  tablero = ['', '', '', '', '', '', '', '', ''];
  turno = 'X';
  activo = true;
  mensajeJuego.textContent = '';
  etiquetaTurno.textContent = 'Turno: X';

  casillas.forEach((c) => {
    c.textContent = '';
    c.disabled = false;
    c.classList.remove('x', 'o');
  });

  if (enviar && modoActual === 'remoto') {
    enviarDatoRed({ tipo: 'reiniciar' });
  }
}

btnReiniciar.addEventListener('click', () => reiniciarTablero(true));

btnCambiarModo.addEventListener('click', () => {
  cerrarRed();
  mostrarVista(vistaModos);
});

btnPantallaCompleta.addEventListener('click', () => {
  if (!document.fullscreenElement) {
    visorJuego.requestFullscreen?.();
  } else {
    document.exitFullscreen?.();
  }
});