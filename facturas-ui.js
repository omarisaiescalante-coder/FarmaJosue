const $ = id => document.getElementById(id);
const setText = (id, valor) => { const elemento = $(id); if (elemento) elemento.textContent = valor; };
const escapar = valor => String(valor ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dinero = valor => 'L. ' + Number(valor || 0).toFixed(2);
let ventas = [];
let solicitudFactura = 0;
function mensaje(texto) { setText('facturas-mensaje', texto); }
async function solicitar(promesa) { const r = await promesa; if (r.error) throw new Error(r.error); return r.datos; }
function formatearDniBusqueda(valor) {
    const digitos = String(valor ?? '').replace(/\D/g, '').slice(0, 13);
    return [digitos.slice(0, 4), digitos.slice(4, 8), digitos.slice(8)].filter(Boolean).join('-');
}
function pintar() {
    const buscar = $('buscar-factura').value.trim().toLowerCase();
    const buscarDigitos = buscar.replace(/\D/g, '');
    $('facturas-filas').innerHTML = ventas.filter(v => [String(v.id_venta), v.numero_factura].some(x => String(x || '').toLowerCase().includes(buscar)) ||
        (buscarDigitos && String(v.dni_cliente || '').replace(/\D/g, '').includes(buscarDigitos))).map(v => `<tr>
        <td>${Number(v.id_venta)}</td><td>${escapar(v.numero_factura)}</td><td>${escapar(v.fecha_venta)}</td><td>${escapar(v.estado)}</td><td>${dinero(v.total)}</td>
        <td><button type="button" data-factura="${v.id_venta}">Ver factura</button></td></tr>`).join('') || '<tr><td colspan="6">No hay facturas para mostrar.</td></tr>';
}
async function cargar() { ventas = await solicitar(window.farmacia.listarVentas()); pintar(); }
async function mostrarFactura(id) {
    const solicitud = ++solicitudFactura;
    try {
        const { venta, detalle } = await solicitar(window.farmacia.obtenerFactura(id));
        if (solicitud !== solicitudFactura) return false;
        $('factura-documento').innerHTML = window.renderizarFactura({ venta, detalle }, id);
        const panel = $('factura-detalle');
        if (!panel.open) panel.showModal();
        return true;
    } catch (error) {
        if (solicitud === solicitudFactura) {
            mensaje(error.message);
            $('facturas-mensaje').scrollIntoView({ block: 'nearest' });
        }
        return false;
    }
}
$('buscar-factura').addEventListener('input', () => {
    const campo = $('buscar-factura');
    if (/^[\d-]*$/.test(campo.value)) campo.value = formatearDniBusqueda(campo.value);
    pintar();
});
$('facturas-filas').addEventListener('click', async e => {
    const boton = e.target.closest('[data-factura]');
    if (boton && await mostrarFactura(Number(boton.dataset.factura))) mensaje('');
});
$('cerrarFactura').addEventListener('click', () => $('factura-detalle').close());
$('imprimir').addEventListener('click', () => window.print());
$('salir').addEventListener('click', async () => { try { await window.farmacia.cerrarSesion(); window.location.href = 'index.html'; } catch (e) { mensaje(e.message); } });
(async () => {
    try {
        if (!window.farmacia) throw new Error('Abre la aplicación con npm start.');
        const s = await window.farmacia.obtenerSesion();
        if (s.error) throw new Error(s.error);
        if (!s.usuario || !['Administrador', 'Cajero'].includes(s.usuario.rol)) { window.location.replace('index.html'); return; }
        setText('sesion-nombre', s.usuario.nombre + ' ' + s.usuario.apellido);
        setText('sesion-rol', s.usuario.rol);
        await cargar();
        $('pagina-facturas').hidden = false;
        mensaje('');
        const parametros = new URLSearchParams(window.location.search);
        const id = parametros.get('id');
        if (id && await mostrarFactura(Number(id)) && parametros.get('imprimir') === '1') window.print();
        window.addEventListener('focus', () => { cargar().catch(() => {}); });
        document.addEventListener('visibilitychange', () => { if (!document.hidden) { cargar().catch(() => {}); } });
        setInterval(() => { cargar().catch(() => {}); }, 5000);
    } catch (error) { mensaje(error.message); }
})();

