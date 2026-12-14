(() => {
    const porId = id => document.getElementById(id);
    const abrir = porId('abrir-reporte');
    const modal = porId('reporte-vencimientos');
    const cerrar = porId('cerrar-vencimientos');
    const filtros = porId('filtros-vencimientos');
    const periodo = porId('periodo-vencimientos');
    const desde = porId('desde-vencimientos');
    const hasta = porId('hasta-vencimientos');
    const consultar = porId('consultar-vencimientos');
    const imprimir = porId('imprimir-vencimientos');
    const pdf = porId('pdf-vencimientos');
    const resultado = porId('rep-resultado');
    const estado = porId('rep-mensaje');
    const claseImpresion = 'imprimiendo-reporte-vencimientos';
    const iso = fecha => `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;
    let version = 0;
    let exportando = false;

    function actualizarControles() {
        consultar.disabled = exportando || resultado.hasAttribute('aria-busy');
        imprimir.disabled = pdf.disabled = exportando || resultado.hidden;
        cerrar.disabled = exportando;
        periodo.disabled = desde.disabled = hasta.disabled = exportando;
    }

    function invalidarReporte(mensaje = '') {
        version++;
        resultado.hidden = true;
        resultado.removeAttribute('aria-busy');
        hasta.setCustomValidity('');
        estado.textContent = mensaje;
        actualizarControles();
    }

    function aplicarPeriodo() {
        const hoy = new Date();
        if (periodo.value === 'hoy') desde.value = hasta.value = iso(hoy);
        if (periodo.value === 'semana') {
            desde.value = iso(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 6));
            hasta.value = iso(hoy);
        }
        if (periodo.value === 'mes') {
            desde.value = iso(new Date(hoy.getFullYear(), hoy.getMonth(), 1));
            hasta.value = iso(new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0));
        }
    }

    abrir.addEventListener('click', () => {
        aplicarPeriodo();
        invalidarReporte();
        modal.showModal();
    });
    cerrar.addEventListener('click', () => modal.close());
    modal.addEventListener('cancel', evento => { if (exportando) evento.preventDefault(); });
    modal.addEventListener('close', () => { invalidarReporte(); abrir.focus(); });
    periodo.addEventListener('change', () => {
        aplicarPeriodo();
        invalidarReporte();
    });
    for (const campo of [desde, hasta]) campo.addEventListener('input', () => {
        periodo.value = 'personalizado';
        invalidarReporte();
    });

    filtros.addEventListener('submit', async evento => {
        evento.preventDefault();
        if (consultar.disabled) return;
        if (desde.value > hasta.value) {
            hasta.setCustomValidity('La fecha final debe ser igual o posterior a la inicial.');
            hasta.reportValidity();
            return;
        }
        invalidarReporte('Consultando vencimientos…');
        const solicitud = version;
        resultado.setAttribute('aria-busy', 'true');
        actualizarControles();
        try {
            const respuesta = await window.reportesMedicamentos.reporteVencimientos({ desde: desde.value, hasta: hasta.value });
            if (solicitud !== version || !modal.open) return;
            if (respuesta.error) throw new Error(respuesta.error);
            const reporte = respuesta.datos;
            const vencidos = reporte.filas.filter(fila => fila.situacion === 'Vencido').length;
            porId('rep-desde').textContent = resultado.dataset.desde = reporte.desde;
            porId('rep-hasta').textContent = resultado.dataset.hasta = reporte.hasta;
            porId('rep-total').textContent = reporte.filas.length;
            porId('rep-vencidos').textContent = vencidos;
            porId('rep-por-vencer').textContent = reporte.filas.length - vencidos;
            const cuerpo = porId('rep-cuerpo');
            cuerpo.replaceChildren();
            for (const lote of reporte.filas) {
                const fila = cuerpo.insertRow();
                for (const valor of [lote.codigo, lote.medicamento, lote.lote, lote.cantidad, lote.vencimiento, lote.situacion]) {
                    fila.insertCell().textContent = valor;
                }
                fila.lastElementChild.className = lote.situacion === 'Vencido' ? 'sit-vencido' : 'sit-por-vencer';
            }
            if (!reporte.filas.length) {
                const celda = cuerpo.insertRow().insertCell();
                celda.colSpan = 6;
                celda.textContent = 'No se encontraron lotes para este período.';
            }
            resultado.hidden = false;
            estado.textContent = '';
        } catch (error) {
            if (solicitud === version) estado.textContent = error.message;
        } finally {
            if (solicitud === version) {
                resultado.removeAttribute('aria-busy');
                actualizarControles();
            }
        }
    });

    imprimir.addEventListener('click', () => {
        if (imprimir.disabled) return;
        document.body.classList.add(claseImpresion);
        window.print();
    });
    window.addEventListener('afterprint', () => document.body.classList.remove(claseImpresion));

    pdf.addEventListener('click', async () => {
        if (pdf.disabled) return;
        exportando = true;
        actualizarControles();
        try {
            const { desde, hasta } = resultado.dataset;
            const respuesta = await window.reportesMedicamentos.reportePdf({ tipo: 'vencimientos', desde, hasta });
            if (respuesta.error) throw new Error(respuesta.error);
            estado.textContent = respuesta.datos.cancelado ? '' : 'PDF guardado en: ' + respuesta.datos.archivo;
        } catch (error) {
            estado.textContent = error.message;
        } finally {
            exportando = false;
            actualizarControles();
        }
    });
})();

