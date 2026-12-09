/* ------------------------------------------------------------------
   Apartamentos La Mazuga · config.js
   Los datos del negocio, todos de ref/DATOS-MAZUGA.md (sus webs, su
   motor MrPlan, su aviso legal). Lo que no consta va como «por
   confirmar» (ver PENDIENTES.md). El HTML lleva los mismos valores
   como respaldo; mandan estos.
   ------------------------------------------------------------------ */
window.MAZUGA_CONFIG = {
  ficticio: false,

  nombre: 'Apartamentos La Mazuga',
  titular: 'Cueto Mazuga, S.L.',
  cif: 'B74032061',
  lugar: 'Poo de Llanes · Asturias',
  direccion: 'Carretera de La Playa s/n · 33509 Poo de Llanes (Asturias)',
  telefono: '985 401 330',
  telefonoEnlace: '+34985401330',
  email: 'cuetomazuga@gmail.com',
  // Registro de turismo: el que citan sus webs y su motor. En Turismo Asturias sale a nombre de otro negocio: por confirmar.
  registro: 'AR-251-AS',

  // Su motor de reservas (MrPlan): la página de reservas y el id de la casa en el motor
  motor: 'https://www.reservaonline.support/asturiaslamazuga/reservas.html',
  idCasa: 582439,

  // Condiciones (las mismas en su motor y en su web)
  anticipo: '25 %',
  diasCancelacion: 15,
  // Entrada y salida: las del buscador de Booking, sin comprobar
  entrada: '16:00',
  salida: '12:00',

  // Los seis apartamentos (tabla de DATOS; fuente principal, su web de 2022)
  apartamentos: [
    { n: 1, planta: 'Planta baja', dormitorios: 2, plazas: 4, banos: 2, camas: 'Una de matrimonio de 135 y dos de 105' },
    { n: 2, planta: 'Planta baja', dormitorios: 2, plazas: 4, banos: 2, camas: 'Una de matrimonio de 150 y dos de 105' },
    { n: 3, planta: 'Primera planta', dormitorios: 3, plazas: 6, banos: 2, camas: 'Una de 150, una de 135 y dos de 105' },
    { n: 4, planta: 'Primera planta', dormitorios: 2, plazas: 4, banos: 2, camas: 'Una de matrimonio de 135 y dos de 105' },
    { n: 5, planta: 'Segunda planta, abuhardillado', dormitorios: 2, plazas: 4, banos: 1, camas: 'Dos dormitorios con dos camas de 90' },
    { n: 6, planta: 'Segunda planta, abuhardillado', dormitorios: 1, plazas: 2, banos: 1, camas: 'Dos camas de 90' },
  ],

  // El conjunto: el origen de data/conjunto-huella.json (para el sol y la luna reales, y el mapa)
  lat: 43.4258000,
  lon: -4.7819273,
  zonaHoraria: 'Europe/Madrid',
};
