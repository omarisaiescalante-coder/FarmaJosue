const { randomBytes, scryptSync } = require('node:crypto');
const { crearAlmacenamientoDemo } = require('./almacenamiento-demo');
const compras = require('./compras-servicio');
const { limitesFechasLote } = require('./fechas-lote');

const nombres = [
    'Paracetamol',
    'Ibuprofeno',
    'Loratadina',
    'Amoxicilina',
    'Naproxeno',
    'Aspirina',
    'Cetirizina',
    'Fexofenadina',
    'Desloratadina',
    'Clorfeniramina',
    'Omeprazol',
    'Esomeprazol',
    'Pantoprazol',
    'Famotidina',
    'Loperamida',
    'Bisacodilo',
    'Simeticona',
    'Dimenhidrinato',
    'Ácido fólico',
    'Vitamina C',
    'Sulfato ferroso',
    'Carbonato de calcio',
    'Gluconato de zinc',
    'Albendazol',
    'Mebendazol',
    'Diclofenaco',
    'Meloxicam',
    'Celecoxib',
    'Azitromicina',
    'Cefalexina',
    'Cefuroxima',
    'Claritromicina',
    'Doxiciclina',
    'Metronidazol',
    'Tinidazol',
    'Fluconazol',
    'Aciclovir',
    'Valaciclovir',
    'Metformina',
    'Glibenclamida',
    'Glimepirida',
    'Losartán',
    'Enalapril',
    'Amlodipino',
    'Hidroclorotiazida',
    'Furosemida',
    'Atenolol',
    'Atorvastatina',
    'Simvastatina',
    'Prednisona',
];

const stockBajo = new Set(['Paracetamol', 'Ibuprofeno', 'Loratadina']);
const vencidos = new Set(['Amoxicilina', 'Naproxeno']);
const conReceta = new Set([
    'Amoxicilina', 'Diclofenaco', 'Meloxicam', 'Celecoxib', 'Azitromicina', 'Cefalexina',
    'Cefuroxima', 'Claritromicina', 'Doxiciclina', 'Metronidazol', 'Tinidazol', 'Fluconazol',
    'Aciclovir', 'Valaciclovir', 'Metformina', 'Glibenclamida', 'Glimepirida', 'Losartán',
    'Enalapril', 'Amlodipino', 'Hidroclorotiazida', 'Furosemida', 'Atenolol', 'Atorvastatina',
    'Simvastatina', 'Prednisona',
]);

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
        const catalogo = [];
        for (const nombre of nombres) {
            const alta = await compras.registrarMedicamento(db, sesion, {
                nombre, laboratorio: 'Sin especificar',
                restriccion: conReceta.has(nombre) ? 'Con Receta Medica' : 'Sin Receta Medica',
            });
            catalogo.push(alta);
        }

        for (const numero of [1, 2]) {
            const fechaCompra = fechaRelativa(-60 + numero * 5);
            const lotes = catalogo.map(({ id_medicamento, nombre }) => ({
                id_medicamento,
                numero_lote: `LOT-${String(id_medicamento).padStart(3, '0')}-${numero}`,
                tipo_medicamento: 'Pastilla',
                presentacion_ingreso: 'Caja',
                cantidad: stockBajo.has(nombre) ? numero + 1 : 30 + numero * 10,
                precio: 5, cajas_por_paquete: 1, paquetes_por_caja: 1, unidades_por_blister: 10,
                fecha_fabricacion: fechaRelativa(-120),
                fecha_vencimiento: fechaRelativa(90 + numero * 60),
                formas_venta: [{ nombre: 'Unidad', cantidad: 1, precio: 8 }],
            }));
            const compra = await compras.guardar(db, sesion, {
                id_distribuidor: 'Distribuidora Central',
                telefono_distribuidor: '9999-0101',
                correo_distribuidor: 'central@example.com',
                fecha_compra: fechaCompra, metodo_pago: 'Efectivo', estado: 'Cancelado', lotes,
            });
            await db.execute(`UPDATE lote SET fecha_ingreso = ? WHERE id_compra =
                (SELECT id_compra FROM compras WHERE numero_factura = ?)`,
            [`${fechaCompra} 09:00:00`, compra.numero_factura]);
        }

        // Carga lotes históricos para que el inventario incluya vencimientos ya ocurridos.
        for (const { id_medicamento, nombre } of catalogo) {
            if (!vencidos.has(nombre)) continue;
            await db.execute("UPDATE lote SET fecha_vencimiento = ?, estado = 'Vencido' WHERE id_medicamento = ?",
                [fechaRelativa(-10), id_medicamento]);
        }
        return db;
    } catch (error) {
        db.cerrar();
        throw error;
    }
}

module.exports = { crearFarmaciaDemo };

