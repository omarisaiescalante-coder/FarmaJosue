const { randomBytes, scryptSync } = require('node:crypto');
const { crearAlmacenamientoDemo } = require('./almacenamiento-demo');
const compras = require('./compras-servicio');
const ventas = require('./ventas-servicios');
const { limitesFechasLote } = require('./fechas-lote');

const medicamentos = [
    ['PAR', 'Paracetamol 500 mg', 'Analgésicos'],
    ['LOR', 'Loratadina 10 mg', 'Antihistamínicos'],
    ['AMO', 'Amoxicilina 500 mg', 'Antibióticos', true],
    ['IBU', 'Ibuprofeno 200 mg', 'Analgésicos'],
    ['VIT', 'Vitamina C 500 mg', 'Vitaminas'],
    ['AMB', 'Ambroxol jarabe', 'Respiratorios'],
    ['DEX', 'Dexametasona ampolla', 'Inyectables', true],
    ['SRO', 'Suero de rehidratación oral', 'Hidratación'],
];

const entradas = [
    { dias: -8, proveedor: 'Central', pago: 'Efectivo', lotes: [
        ['PAR', 'Pastilla', 2, 120, 7, [['Caja', 2, 100]]],
        ['LOR', 'Pastilla', 3, 15, 365, [['Unidad', 1, 25]]],
        ['AMO', 'Pastilla', 3, 165, 180, [['Caja', 2, 135], ['Unidad', 10, 4]]],
    ] },
    { dias: -5, proveedor: 'Norte', pago: 'Credito', lotes: [
        ['PAR', 'Pastilla', 3, 125, 120, [['Caja', 2, 105]]],
        ['IBU', 'Pastilla', 2, 140, 240, [['Caja', 2, 125], ['Blister', 5, 28], ['Unidad', 10, 3.5]]],
        ['VIT', 'Pastilla', 1, 95, 270, [['Blister', 5, 24], ['Unidad', 10, 3]]],
    ] },
    { dias: -3, proveedor: 'Central', pago: 'Transferencia', lotes: [
        ['AMB', 'Frasco', 8, 40, 300, [['Unidad', 1, 65]]],
        ['DEX', 'Ampolla', 1, 180, 30, [['Caja', 2, 145], ['Unidad', 5, 32]]],
        ['SRO', 'Suero', 12, 18, 200, [['Unidad', 1, 29]]],
    ] },
    { dias: -1, proveedor: 'Norte', pago: 'Tarjeta', lotes: [
        ['IBU', 'Pastilla', 1, 75, 150, [['Blister', 5, 29]]],
        ['VIT', 'Pastilla', 2, 110, 190, [['Caja', 2, 100], ['Blister', 5, 24]]],
    ] },
];

function fechaRelativa(dias) {
    const fecha = new Date();
    fecha.setDate(fecha.getDate() + dias);
    return limitesFechasLote(fecha).hoy;
}

async function crearFarmaciaDemo() {
    const db = crearAlmacenamientoDemo();
    try {
        const sal = randomBytes(16).toString('hex');
        const hash = scryptSync('Demo1234', sal, 64).toString('hex');
        const [admin] = await db.execute(`INSERT INTO usuarios
            (nombre, apellido, nombre_usuario, contrasena, rol)
            VALUES ('Farmacia', 'Demo', 'demo', ?, 'Administrador')`, [`${sal}:${hash}`]);
        const sesion = { id_usuario: admin.insertId };
        const ids = new Map();
        for (const [codigo, nombre, categoria, receta] of medicamentos) {
            const alta = await compras.registrarMedicamento(db, sesion, {
                codigo: `DEMO-${codigo}`, nombre, categoria, laboratorio: 'Laboratorio Demo',
                restriccion: receta ? 'Con Receta Medica' : 'Sin Receta Medica',
            });
            ids.set(codigo, alta.id_medicamento);
        }
        for (const [indice, entrada] of entradas.entries()) {
            const fecha = fechaRelativa(entrada.dias);
            const lotes = entrada.lotes.map(([codigo, tipo, cantidad, precio, vence, formas], posicion) => {
                const individual = formas.length === 1 && formas[0][0] === 'Unidad' && formas[0][1] === 1;
                return {
                    id_medicamento: ids.get(codigo),
                    numero_lote: `DEMO-${codigo}-${indice + 1}${posicion + 1}`,
                    tipo_medicamento: tipo, presentacion_ingreso: 'Caja', cantidad, precio,
                    cajas_por_paquete: 1, paquetes_por_caja: individual ? 1 : 5,
                    unidades_por_blister: 10,
                    fecha_fabricacion: fechaRelativa(-45), fecha_vencimiento: fechaRelativa(vence),
                    formas_venta: formas.map(([nombre, cantidad, precio]) => ({ nombre, cantidad, precio })),
                };
            });
            const compra = await compras.guardar(db, sesion, {
                id_distribuidor: `Distribuidora Demo ${entrada.proveedor}`,
                telefono_distribuidor: entrada.proveedor === 'Central' ? '9999-0101' : '9999-0102',
                correo_distribuidor: `${entrada.proveedor.toLowerCase()}@example.com`,
                fecha_compra: fecha, metodo_pago: entrada.pago,
                estado: entrada.pago === 'Credito' ? 'A Credito' : 'Cancelado', lotes,
            });
            await db.execute(`UPDATE lote SET fecha_ingreso = ? WHERE id_compra =
                (SELECT id_compra FROM compras WHERE numero_factura = ?)`,
            [`${fecha} 09:00:00`, compra.numero_factura]);
        }

        const { presentaciones } = await ventas.cargar(db, sesion);
        const historial = [
            { dias: -4, pago: 'Efectivo', items: [['DEMO-PAR-11', 'Caja', 1], ['DEMO-LOR-12', 'Unidad', 1]] },
            { dias: -2, pago: 'Tarjeta', items: [['DEMO-IBU-22', 'Blister', 2], ['DEMO-SRO-33', 'Unidad', 2]] },
            { dias: 0, pago: 'Transferencia', items: [['DEMO-IBU-22', 'Unidad', 3], ['DEMO-AMB-31', 'Unidad', 1]] },
        ];
        for (const venta of historial) {
            const items = venta.items.map(([lote, forma, cantidad]) => {
                const presentacion = presentaciones.find(p => p.numero_lote === lote && p.nombre_presentacion === forma);
                return { id_presentacion: presentacion.id_presentacion, cantidad };
            });
            const registro = await ventas.guardar(db, sesion, {
                items, metodo_pago: venta.pago, monto_recibido: 200,
            });
            if (venta.dias) {
                await db.execute('UPDATE ventas SET fecha_venta = ? WHERE id_venta = ?',
                    [`${fechaRelativa(venta.dias)} 11:30:00`, registro.id_venta]);
            }
        }
        return db;
    } catch (error) {
        db.cerrar();
        throw error;
    }
}

module.exports = { crearFarmaciaDemo };
