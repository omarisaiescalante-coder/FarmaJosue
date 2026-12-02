(() => {
    const escapar = valor => String(valor ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const dinero = valor => 'L. ' + Number(valor ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const fecha = valor => valor ? String(valor).slice(0, 10).split('-').reverse().join('/') : '—';
    const fila = (etiqueta, valor) => `<dt>${etiqueta}</dt><dd>${escapar(valor)}</dd>`;
    const unidades = ['cero', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez',
        'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve',
        'veinte', 'veintiún', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
    const decenas = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
    const centenas = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];
    function enteroEnLetras(n) {
        if (n < 30) return unidades[n];
        if (n < 100) return decenas[Math.floor(n / 10)] + (n % 10 ? ' y ' + unidades[n % 10] : '');
        if (n === 100) return 'cien';
        if (n < 1000) return centenas[Math.floor(n / 100)] + (n % 100 ? ' ' + enteroEnLetras(n % 100) : '');
        const escala = n < 1e6 ? 1000 : 1e6;
        const grupos = Math.floor(n / escala);
        const prefijo = escala === 1000
            ? (grupos === 1 ? 'mil' : enteroEnLetras(grupos) + ' mil')
            : (grupos === 1 ? 'un millón' : enteroEnLetras(grupos) + ' millones');
        return prefijo + (n % escala ? ' ' + enteroEnLetras(n % escala) : '');
    }
    function totalEnLetras(total) {
        const centavos = Math.round(Number(total) * 100);
        if (!Number.isSafeInteger(centavos) || centavos < 0) return '';
        const lempiras = Math.floor(centavos / 100);
        const moneda = lempiras === 1 ? 'lempira' : lempiras > 0 && lempiras % 1e6 === 0 ? 'de lempiras' : 'lempiras';
        return `${enteroEnLetras(lempiras)} ${moneda} con ${String(centavos % 100).padStart(2, '0')}/100`;
    }
    function subtotales(detalle) {
        if (!detalle.length || detalle.some(linea => linea.aplica_isv == null)) {
            return fila('Desglose de ISV', 'Clasificación histórica no registrada');
        }
        const sumar = gravado => detalle.filter(l => Boolean(Number(l.aplica_isv)) === gravado)
            .reduce((suma, l) => suma + Math.round(Number(l.subtotal) * 100) - Math.round(Number(l.descuento ?? 0) * 100), 0) / 100;
        return fila('Base exenta', dinero(sumar(false))) + fila('Base gravada al 15 %', dinero(sumar(true)));
    }

    function renderizarArticulo(articulo) {
        const cantidad = Number(articulo.cantidad);
        const presentacion = articulo.nombre_presentacion || 'Unidad';
        const nombres = {
            Caja: ['caja', 'cajas'],
            Unidad: ['unidad', 'unidades'],
            Frasco: ['frasco', 'frascos'],
            Blister: ['blíster', 'blísteres'],
            Pastilla: ['pastilla', 'pastillas'],
        };
        const forma = Object.hasOwn(nombres, presentacion) ? nombres[presentacion][cantidad === 1 ? 0 : 1] : presentacion;
        const lotes = articulo.lotes ?? [];
        return `
            <li class="factura-articulo">
                <div class="factura-articulo-cabecera">
                    <strong>${escapar(articulo.nombre)}</strong>
                    <strong>${dinero(articulo.subtotal)}</strong>
                </div>
                <p>${cantidad} ${escapar(forma)} × ${dinero(articulo.precio_unitario)}</p>
                ${lotes.length ? `<ul class="factura-lotes">${lotes.map(lote => `<li>Lote ${escapar(lote.numero_lote)} · Vence ${escapar(fecha(lote.vence_lote))}${lotes.length > 1 ? ` · ${escapar(lote.cantidad_unidades)} unidades de inventario` : ''}</li>`).join('')}</ul>` : '<p>Lote y vencimiento sin registro</p>'}
            </li>`;
    }

    window.renderizarFactura = ({ venta, detalle }, id) => `
        <header class="factura-cabecera">
            <img src="assets/logo-farmajosue.png" alt="" width="48" height="48">
            <h1>Farmacia Josué</h1>
            <p class="factura-tipo">Factura</p>
            <h2>${escapar(venta.numero_factura || ('Venta ' + id))}</h2>
        </header>
        <dl class="factura-datos">
            ${fila('Fecha', [fecha(venta.fecha_venta), String(venta.fecha_venta || '').slice(11, 19)].filter(Boolean).join(' '))}
            ${fila('Estado', venta.estado || '—')}
            ${venta.vendedor ? fila('Atendió', venta.vendedor) : ''}
            ${fila('Pago', venta.metodo_pago || '—')}
            ${fila('Comprador', venta.dni_cliente ? 'Identificado con DNI' : 'CONSUMIDOR FINAL')}
            ${fila('DNI', venta.dni_cliente || 'Sin DNI registrado')}
            ${Number(venta.requiere_receta) === 1 ? fila('Receta', 'Requerida') : ''}
        </dl>
        <section class="factura-seccion">
            <h3>Medicamentos</h3>
            <ul class="factura-articulos">${detalle.map(renderizarArticulo).join('')}</ul>
        </section>
        <section class="factura-seccion">
            <h3>Resumen del cobro</h3>
            <dl class="factura-datos factura-importes">
                ${fila('Subtotal', dinero(venta.subtotal))}
                ${Number(venta.descuento) !== 0 && venta.descuento != null ? fila('Descuento', dinero(venta.descuento)) : ''}
                ${subtotales(detalle)}
                ${fila('ISV cobrado', dinero(venta.impuesto))}
                <dt class="factura-total">Total</dt><dd class="factura-total">${dinero(venta.total)}</dd>
                ${venta.metodo_pago === 'Efectivo' && venta.monto_recibido != null
                    ? fila('Recibido', dinero(venta.monto_recibido)) + fila('Cambio', dinero(venta.cambio)) : ''}
            </dl>
            <p class="factura-total-letras">${escapar(totalEnLetras(venta.total))}</p>
        </section>
        <footer class="factura-pie">Original: Cliente · Copia: Emisor</footer>`;
})();
