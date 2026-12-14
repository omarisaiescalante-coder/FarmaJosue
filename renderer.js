// Login conectado a MySQL mediante el proceso principal de Electron.
// Obtiene los elementos del login y el panel para mostrar u ocultar cada vista.
const login = document.getElementById('login');
const panel = document.getElementById('panel');
const formulario = document.getElementById('login-form');
const error = document.getElementById('error-login');
let sesionActual = null;
const recordarUsuario = document.getElementById('rememberUser');
const verContrasena = document.getElementById('togglePassword');
const accesoDemo = document.getElementById('acceso-demo');
if (accesoDemo) accesoDemo.hidden = !window.farmacia.esDemo;
function mostrarContrasena(visible) {
    document.getElementById('contrasena').type = visible ? 'text' : 'password';
    verContrasena.querySelector('.ojo-tachado').toggleAttribute('hidden', !visible);
    verContrasena.setAttribute('aria-pressed', String(visible));
    verContrasena.setAttribute('aria-label', visible ? 'Ocultar contraseña' : 'Mostrar contraseña');
    verContrasena.title = visible ? 'Ocultar contraseña' : 'Mostrar contraseña';
}
function cargarUsuarioRecordado() {
    let usuario = '';
    try { usuario = localStorage.getItem('usuarioRecordado') || ''; } catch {}
    document.getElementById('usuario').value = usuario;
    recordarUsuario.checked = Boolean(usuario);
    document.getElementById(usuario ? 'contrasena' : 'usuario').focus();
}
verContrasena.addEventListener('click', () => {
    mostrarContrasena(document.getElementById('contrasena').type === 'password');
    document.getElementById('contrasena').focus();
});
recordarUsuario.addEventListener('change', () => {
    if (!recordarUsuario.checked) {
        try { localStorage.removeItem('usuarioRecordado'); } catch {}
    }
});
cargarUsuarioRecordado();
// Muestra la bienvenida y mueve el foco al título principal.
function mostrarInicio() {
    document.getElementById('bienvenida').hidden = false;
    const accesos = {
        usuarios: ['Administrador'],
        medicamentos: ['Administrador', 'Cajero', 'Dispensador'],
        compras: ['Administrador', 'Dispensador'],
        ventas: ['Administrador', 'Cajero'],
        facturas: ['Administrador', 'Cajero'],
    };
    for (const [modulo, roles] of Object.entries(accesos)) {
        document.getElementById(`abrir-${modulo}`).hidden = !roles.includes(sesionActual.rol);
    }
    const puedeVerVentas = accesos.ventas.includes(sesionActual.rol);
    document.getElementById('resumen-ventas-panel').hidden = !puedeVerVentas;
    document.querySelector('.ventas-resumen-grid').hidden = !puedeVerVentas;
    const hoy = new Date();
    const hora = Number(new Intl.DateTimeFormat('es-HN', { timeZone: 'America/Tegucigalpa', hour: 'numeric', hourCycle: 'h23' }).format(hoy));
    const saludo = hora < 12 ? 'Buenos días' : hora < 18 ? 'Buenas tardes' : 'Buenas noches';
    document.getElementById('panel-titulo').textContent = `${saludo}, ${sesionActual.nombre}`;
    document.getElementById('dashboard-fecha').textContent = new Intl.DateTimeFormat('es-HN', { timeZone: 'America/Tegucigalpa', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(hoy);
    if (puedeVerVentas) cargarTotalVentas();
    cargarStockCritico();
    document.title = 'Panel principal | Farmacia Josué';
    document.getElementById('panel-titulo').focus();
}

let consultaVentas = 0;
let ventasPorDia = [];
const periodoVentas = document.getElementById('ventas-periodo');
periodoVentas?.addEventListener('change', dibujarVentasSemana);

const formatoMoneda = new Intl.NumberFormat('es-HN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const moneda = valor => 'L ' + formatoMoneda.format(valor);
async function cargarTotalVentas() {
    const consulta = ++consultaVentas;
    const total = document.getElementById('dashboard-total-ventas');
    const mensaje = document.getElementById('dashboard-ventas-mensaje');
    total.textContent = 'Cargando…';
    mensaje.textContent = 'Consultando ventas registradas';
    document.getElementById('dashboard-ventas-dia').textContent = 'Cargando…';
    document.getElementById('dashboard-ventas-dia-mensaje').textContent = 'Consultando las ventas de hoy';
    document.getElementById('ventas-semana-total').textContent = 'Cargando…';
    document.getElementById('ventas-semana-mensaje').textContent = '';
    document.getElementById('ventas-semana-grafico').replaceChildren();
    try {
        const resultado = await window.farmacia.resumenVentas();
        if (consulta !== consultaVentas || !sesionActual) return;
        if (resultado.error) throw new Error(resultado.error);
        total.textContent = moneda(Number(resultado.datos.total));
        mensaje.textContent = `${resultado.datos.cantidad} ventas completadas · Acumulado histórico`;
        const hoy = resultado.datos.semana.at(-1);
        document.getElementById('dashboard-ventas-dia').textContent = moneda(hoy.total);
        document.getElementById('dashboard-ventas-dia-mensaje').textContent = `${hoy.cantidad} ventas completadas · Hoy`;
        ventasPorDia = resultado.datos.semana;
        document.getElementById('ventas-semana-total').textContent = moneda(ventasPorDia.reduce((suma, dia) => suma + dia.total, 0));
        document.getElementById('ventas-semana-mensaje').textContent = 'Últimos 7 días';
        dibujarVentasSemana();
    } catch (problema) {
        if (consulta !== consultaVentas || !sesionActual) return;
        total.textContent = 'No disponible';
        document.getElementById('dashboard-ventas-dia').textContent = 'No disponible';
        document.getElementById('dashboard-ventas-dia-mensaje').textContent = 'No se pudieron consultar las ventas de hoy.';
        mensaje.textContent = 'No se pudo consultar el total. Volvé a entrar al panel para reintentar.';
        document.getElementById('ventas-semana-total').textContent = 'No disponible';
        document.getElementById('ventas-semana-mensaje').textContent = 'No se pudieron cargar las estadísticas.';
    }
}

function dibujarVentasSemana() {
    if (!ventasPorDia.length) return;
    const dias = ventasPorDia.slice(-Number(periodoVentas.value));
    const grafico = document.getElementById('ventas-semana-grafico');
    const fechaCorta = new Intl.DateTimeFormat('es-HN', { weekday: 'short', timeZone: 'UTC' });
    const izquierda = 35, derecha = 525, arriba = 19, abajo = 173;
    const paso = Math.max(1, Math.ceil(Math.max(...dias.map(dia => dia.cantidad)) / 4));
    const x = i => izquierda + (derecha - izquierda) * i / (dias.length - 1);
    const y = cantidad => abajo - (abajo - arriba) * cantidad / (paso * 4);
    function elemento(tipo, atributos, texto) {
        const nodo = document.createElementNS('http://www.w3.org/2000/svg', tipo);
        for (const [nombre, valor] of Object.entries(atributos)) nodo.setAttribute(nombre, valor);
        if (texto !== undefined) nodo.textContent = texto;
        return nodo;
    }
    const svg = elemento('svg', {
        viewBox: '0 0 549 205', role: 'img',
        'aria-label': 'Ventas completadas por día. ' + dias.map(dia => dia.fecha + ': ' + dia.cantidad + ' ventas').join('; '),
    });
    for (let i = 0; i <= 4; i++) {
        const nivel = i * paso;
        svg.append(
            elemento('line', { x1: izquierda, x2: derecha, y1: y(nivel), y2: y(nivel) }),
            elemento('text', { x: izquierda - 8, y: y(nivel), 'text-anchor': 'end', 'dominant-baseline': 'middle' }, nivel),
        );
    }
    dias.forEach((dia, i) => {
        const nombre = fechaCorta.format(new Date(dia.fecha + 'T12:00:00Z'));
        svg.append(
            elemento('line', { x1: x(i), x2: x(i), y1: arriba, y2: abajo }),
            elemento('text', { x: x(i), y: abajo + 22, 'text-anchor': 'middle' }, nombre),
        );
    });
    svg.append(elemento('polyline', { points: dias.map((dia, i) => [x(i), y(dia.cantidad)].join(',')).join(' ') }));
    dias.forEach((dia, i) => {
        const punto = elemento('circle', { cx: x(i), cy: y(dia.cantidad), r: 5 });
        punto.append(elemento('title', {}, dia.fecha + ': ' + dia.cantidad + ' ventas ? ' + moneda(dia.total)));
        svg.append(punto);
    });
    grafico.replaceChildren(svg);
}

async function cargarStockCritico() {
    const sesion = sesionActual;
    const filas = document.getElementById('stock-critico-filas');
    const estado = document.getElementById('stock-critico-estado');
    filas.replaceChildren();
    estado.textContent = 'Consultando inventario?';
    try {
        const resultado = await window.farmacia.listarMedicamentos();
        if (sesionActual !== sesion) return;
        if (resultado.error) throw new Error(resultado.error);
        const limiteCritico = 12;
        const criticos = resultado.datos
            .filter(med => med.estado !== 'Inactivo' && med.stock_total <= limiteCritico)
            .sort((a, b) => a.stock_total - b.stock_total || a.nombre.localeCompare(b.nombre, 'es'));
        for (const med of criticos.slice(0, 3)) {
            const fila = document.createElement('tr');
            const nombre = document.createElement('td');
            const stock = document.createElement('td');
            const cantidad = document.createElement('span');
            nombre.textContent = med.nombre;
            cantidad.textContent = med.stock_total;
            stock.append(cantidad);
            fila.append(nombre, stock);
            filas.append(fila);
        }
        estado.textContent = criticos.length ? '' : 'No hay medicamentos con stock crítico.';
    } catch {
        if (sesionActual === sesion) estado.textContent = 'No se pudo consultar el inventario.';
    }
}

// Intercepta el formulario y solicita el inicio de sesión sin recargar la página.
formulario.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const boton = formulario.querySelector('button[type="submit"]');
    if (boton.disabled) return;
    const usuario = document.getElementById('usuario').value.trim();
    const contrasena = document.getElementById('contrasena');
    // Deshabilita el botón mientras espera para evitar solicitudes repetidas.
    boton.disabled = true;
    boton.textContent = 'Verificando...';
    error.hidden = true;
    try {
        if (!window.farmacia)
            throw new Error('Abrí la aplicación con npm start para conectar a MySQL.');
        const resultado = await window.farmacia.iniciarSesion(usuario, contrasena.value);
        if (resultado.error) throw new Error(resultado.error);
        try {
            if (recordarUsuario.checked) localStorage.setItem('usuarioRecordado', usuario);
            else localStorage.removeItem('usuarioRecordado');
        } catch {}
        mostrarContrasena(false);
        // Muestra el nombre y rol; el acceso a Usuarios se ofrece a administradores.
        sesionActual = resultado.usuario;
        document.getElementById('abrir-usuarios').hidden =
            sesionActual.rol !== 'Administrador';
        document.getElementById('sesion-nombre').textContent =
            resultado.usuario.nombre + ' ' + resultado.usuario.apellido;
        document.getElementById('sesion-rol').textContent = resultado.usuario.rol;
        formulario.reset();
        login.hidden = true;
        panel.hidden = false;
        mostrarInicio();
    // Muestra el error; finally vuelve a habilitar el botón aunque falle el acceso.
    } catch (problema) {
        error.textContent = problema.message || 'No se pudo iniciar sesión.';
        error.hidden = false;
        contrasena.focus();
        contrasena.select();
    } finally {
        boton.disabled = false;
        boton.textContent = 'Iniciar sesión';
    }
});

// Oculta el error anterior cuando se corrigen las credenciales.
formulario.addEventListener('input', () => {
    error.hidden = true;
});
// El nombre de la farmacia lleva de nuevo al panel de bienvenida.
document.getElementById('inicio').addEventListener('click', (evento) => {
    evento.preventDefault();
    mostrarInicio();
});
// Cierra la sesión, limpia los datos visibles y vuelve al login.
document.getElementById('salir').addEventListener('click', async () => {
    await window.farmacia.cerrarSesion();
    sesionActual = null;
    document.getElementById('abrir-usuarios').hidden = true;
    document.getElementById('sesion-nombre').textContent = '';
    document.getElementById('sesion-rol').textContent = '';
    panel.hidden = true;
    login.hidden = false;
    formulario.reset();
    error.hidden = true;
    document.title = 'Farmacia Josué';
    mostrarContrasena(false);
    cargarUsuarioRecordado();
});

// El proceso principal conserva la sesión al cambiar de página.
// Navega a la página independiente del módulo de usuarios.
document.getElementById('abrir-usuarios').addEventListener('click', () => {
    window.location.href = 'usuarios.html';
});
document.getElementById('abrir-compras').addEventListener('click', () => {
    window.location.href = 'compras.html';
});
const botonVentas = document.getElementById('abrir-ventas');
document.getElementById('abrir-medicamentos').addEventListener('click', () => {
    window.location.href = 'medicamentos.html';
});
if (botonVentas) {
    botonVentas.addEventListener('click', () => {
        window.location.href = 'ventas.html';
    });
}
// Navega a la página independiente del módulo de facturas.
const botonFacturas = document.getElementById('abrir-facturas');
if (botonFacturas) {
    botonFacturas.addEventListener('click', () => {
        window.location.href = 'facturas.html';
    });
}

// Restaura el panel al volver de Usuarios sin pedir otra vez la contraseña.
async function recuperarSesion() {
    if (!window.farmacia) return;
    const boton = formulario.querySelector('button[type="submit"]');
    boton.disabled = true;
    try {
        const resultado = await window.farmacia.obtenerSesion();
        if (resultado.error) throw new Error(resultado.error);
        if (!resultado.usuario) return;
        sesionActual = resultado.usuario;
        document.getElementById('abrir-usuarios').hidden =
            sesionActual.rol !== 'Administrador';
        document.getElementById('sesion-nombre').textContent =
            sesionActual.nombre + ' ' + sesionActual.apellido;
        document.getElementById('sesion-rol').textContent = sesionActual.rol;
        login.hidden = true;
        panel.hidden = false;
        mostrarInicio();
    } catch (problema) {
        error.textContent = problema.message;
        error.hidden = false;
    } finally {
        boton.disabled = false;
    }
}
// Comprueba si hay una sesión al cargar index.html.
recuperarSesion();

