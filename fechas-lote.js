(function (root) {
    const fechaLocal = dia => `${dia.getFullYear()}-${String(dia.getMonth() + 1).padStart(2, '0')}-${String(dia.getDate()).padStart(2, '0')}`;

    function limitesFechasLote(hoy = new Date()) {
        return { hoy: fechaLocal(hoy) };
    }

    function fechaValida(valor) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
        const fecha = new Date(valor + 'T12:00:00Z');
        return Number.isFinite(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor;
    }

    function erroresFechasLote(lote, hoy = fechaLocal(new Date())) {
        const errores = [];
        const creacion = lote.fecha_fabricacion;
        const expiracion = lote.fecha_vencimiento;
        if ((creacion || lote.presentacion_ingreso) && (!fechaValida(creacion) || creacion > hoy))
            errores.push('Elegí una fecha de creación válida, anterior o igual a hoy.');
        if (!fechaValida(expiracion) || expiracion <= hoy)
            errores.push('Elegí una fecha de expiración válida, posterior a hoy.');
        return errores;
    }

    if (typeof module !== 'undefined') module.exports = { limitesFechasLote, fechaValida, erroresFechasLote };
    else Object.assign(root, { limitesFechasLote, erroresFechasLote });
})(typeof window !== 'undefined' ? window : globalThis);

