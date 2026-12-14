(function (raiz, fabrica) {
    if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.CalculosVenta = fabrica();
    }
})(typeof self !== 'undefined' ? self : this, function () {

    const EDAD_TERCERA = 60;
    const DESCUENTO_TERCERA = 25;
    const EDAD_CUARTA = 80;
    const DESCUENTO_CUARTA = 30;

    // Formatear DNI
    function formatearDni(valor) {
        const d = String(valor ?? '').replace(/\D/g, '').slice(0, 13);

        return [
            d.slice(0, 4),
            d.slice(4, 8),
            d.slice(8)
        ].filter(Boolean).join('-');
    }

    // Validar DNI
    function dniValido(dni, hoy = new Date()) {
        const m = /^(\d{4})-(\d{4})-(\d{5})$/.exec(String(dni ?? ''));

        if (!m) return false;

        const depto = Number(m[1].slice(0, 2));
        const muni = Number(m[1].slice(2, 4));
        const anio = Number(m[2]);

        return depto >= 1 &&
            depto <= 18 &&
            muni >= 1 &&
            anio >= 1900 &&
            anio <= hoy.getFullYear();
    }

    // Calcular edad aproximada a partir del año de nacimiento del DNI
    function edadDesdeDni(dni, hoy = new Date()) {
        if (!dniValido(dni, hoy)) return null;

        return hoy.getFullYear() - Number(String(dni).slice(5, 9));
    }

    function edadLimite(dni, hoy = new Date()) {
        const edad = edadDesdeDni(dni, hoy);
        return edad === EDAD_TERCERA || edad === EDAD_CUARTA;
    }

    function edadDesdeFechaNacimiento(dni, fecha, hoy = new Date()) {
        const edad = edadDesdeDni(dni, hoy);
        if (edad === null || !/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha.slice(0, 4) !== dni.slice(5, 9)) return null;
        const nacimiento = new Date(fecha + 'T12:00:00Z');
        if (!Number.isFinite(nacimiento.getTime()) || nacimiento.toISOString().slice(0, 10) !== fecha) return null;
        const mes = nacimiento.getUTCMonth();
        const dia = nacimiento.getUTCDate();
        const faltaCumplir = hoy.getMonth() < mes || (hoy.getMonth() === mes && hoy.getDate() < dia);
        return edad - Number(faltaCumplir);
    }

    // Descuentos por edad (no se acumulan): tercera edad desde los 60 años (25 %) y cuarta edad desde los 80 (30 %)
    function porcentajeDescuento(edad) {
        if (
            edad === null ||
            edad === undefined ||
            edad === '' ||
            !Number.isFinite(Number(edad))
        ) {
            return 0;
        }

        if (Number(edad) >= EDAD_CUARTA) return DESCUENTO_CUARTA;

        return Number(edad) >= EDAD_TERCERA
            ? DESCUENTO_TERCERA
            : 0;
    }

    function nombreDescuento(porcentaje) {
        if (porcentaje === DESCUENTO_CUARTA) return 'cuarta edad';

        return porcentaje === DESCUENTO_TERCERA
            ? 'tercera edad'
            : '';
    }

    function descuentosLinea(importe, porcentajeEdad, porcentajeEspecial = 0) {
        const edad = Math.round(importe * porcentajeEdad / 100);
        return { edad, especial: Math.round((importe - edad) * porcentajeEspecial / 100) };
    }

    function calcularVenta(lineas, edad, porcentajeEspecial = 0) {
        if (!Number.isInteger(porcentajeEspecial) || porcentajeEspecial < 0 || porcentajeEspecial > 100) {
            throw new Error('El descuento especial debe ser un porcentaje entero entre 0 y 100.');
        }
        const porcentaje = porcentajeDescuento(edad);

        let subtotal = 0;
        let descuento = 0;
        let descuentoEspecial = 0;

        for (const linea of lineas) {
            if (
                !Number.isSafeInteger(linea.precio) ||
                linea.precio < 0 ||
                !Number.isSafeInteger(linea.cantidad) ||
                linea.cantidad < 1
            ) {
                throw new Error('Precio o cantidad inválida.');
            }

            const importe = linea.precio * linea.cantidad;

            const rebaja = descuentosLinea(importe, porcentaje, porcentajeEspecial);
            subtotal += importe;
            descuento += rebaja.edad + rebaja.especial;
            descuentoEspecial += rebaja.especial;

            if (
                ![
                    subtotal,
                    descuento,
                    subtotal - descuento
                ].every(Number.isSafeInteger)
            ) {
                throw new Error(
                    'El total excede el máximo permitido.'
                );
            }
        }

        return {
            subtotal,
            descuento,
            descuentoEspecial,
            total: subtotal - descuento,
            porcentajeDescuento: porcentaje
        };
    }

    // Calcular cambio
    function calcularCambio(total, recibido) {
        if (
            ![total, recibido].every(
                n => Number.isSafeInteger(n) && n >= 0
            )
        ) {
            throw new Error('Importe de pago inválido.');
        }

        return {
            suficiente: recibido >= total,
            cambio: Math.max(0, recibido - total),
            faltante: Math.max(0, total - recibido)
        };
    }

    return {
        EDAD_TERCERA,
        DESCUENTO_TERCERA,
        EDAD_CUARTA,
        DESCUENTO_CUARTA,
        formatearDni,
        dniValido,
        edadDesdeDni,
        edadLimite,
        edadDesdeFechaNacimiento,
        porcentajeDescuento,
        nombreDescuento,
        calcularVenta,
        descuentosLinea,
        calcularCambio
    };
});

