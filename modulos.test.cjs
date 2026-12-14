const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ventas = require('./ventas-servicios');
const medicamentos = require('./medicamentos-servicio');
const usuarios = require('./usuarios');
const { autorizar } = require('./sesion-servicio');

test('Los permisos se verifican con el rol activo de la base y no con el declarado en la sesión', async () => {
    const matriz = { Administrador: ['medicamentos', 'editarMedicamentos', 'ventas', 'compras'], Cajero: ['medicamentos', 'ventas'], Dispensador: ['medicamentos', 'editarMedicamentos', 'compras'] };
    for (const [rol, modulos] of Object.entries(matriz)) {
        const db = { execute: async (_sql, args) => [args.slice(1).includes(rol) ? [{ id_usuario: 1 }] : []] };
        for (const modulo of ['medicamentos', 'editarMedicamentos', 'ventas', 'compras']) {
            const resultado = autorizar(db, { id_usuario: 1, rol: 'Administrador' }, modulo);
            if (modulos.includes(modulo)) await resultado;
            else await assert.rejects(resultado);
        }
    }
});

test('Usuarios exige identidad, teléfono y contraseña con los requisitos antes de escribir', async () => {
    const consultas = [];
    const db = { execute: async (sql) => { consultas.push(sql); return [[{ id_usuario: 1 }]]; } };
    const datos = { nombre: 'Ana', apellido: 'Pérez', identidad: '0801-2000-12345', telefono: '9999-1234', correo: '', direccion: '', nombre_usuario: 'ana', rol: 'Cajero', estado: 'Activo', contrasena: 'Clave123!' };
    for (const cambio of [
        { identidad: '' }, { identidad: '0801200012345' }, { identidad: '0801-2000-123456' },
        { telefono: '' }, { telefono: '99991234' }, { telefono: '9999-12345' },
        { contrasena: 'Clave12!' }, { contrasena: 'clave123!' }, { contrasena: 'Claveabc!' },
        { contrasena: 'Clave1234' }, { contrasena: 'Clave123 ' },
    ]) await assert.rejects(usuarios.guardar(db, { id_usuario: 1 }, { ...datos, ...cambio }));
    assert(consultas.every(sql => sql.startsWith('SELECT')));
    await usuarios.guardar(db, { id_usuario: 1 }, datos);
    assert(consultas.at(-1).startsWith('INSERT'));
    await usuarios.guardar(db, { id_usuario: 1 }, { ...datos, id_usuario: 2, contrasena: '' });
    assert(consultas.at(-1).startsWith('UPDATE'));
    assert(!consultas.at(-1).includes('contrasena'));
});

test('Cada operación del puente tiene un controlador Electron registrado', () => {
    const canales = new Map();
    const db = {};
    const electron = { ipcMain: { handle: (canal, fn) => canales.set(canal, fn) }, app: { whenReady: () => ({ then() {} }), on() {} } };
    vm.runInNewContext(fs.readFileSync('main.js', 'utf8'), {
        require: nombre => nombre === 'electron' ? electron : nombre === './database' ? db : require(nombre),
        console, __dirname, process,
    });
    const puente = fs.readFileSync('puente.js', 'utf8');
    for (const [, canal] of puente.matchAll(/ipcRenderer\.invoke\('([^']+)'/g)) assert(canales.has(canal), canal);
});
test('Todos los scripts locales referenciados por HTML existen y compilan', () => {
    for (const archivo of fs.readdirSync('.').filter(f => f.endsWith('.html'))) {
        for (const [, src] of fs.readFileSync(archivo, 'utf8').matchAll(/<script[^>]+src="([^"]+)"/g)) {
            if (/^https?:/.test(src)) continue;
            assert(fs.existsSync(src), `${archivo}: ${src}`);
            new vm.Script(fs.readFileSync(src, 'utf8'), { filename: src });
        }
    }
});

test('una consulta pendiente no restaura la sesión después de cerrar sesión', async () => {
    const canales = new Map();
    const usuario = { id_usuario: 1 };
    let responder;
    const db = { execute: () => new Promise(resolve => { responder = resolve; }) };
    const electron = { ipcMain: { handle: (canal, fn) => canales.set(canal, fn) }, app: { whenReady: () => ({ then() {} }), on() {} } };
    vm.runInNewContext(fs.readFileSync('main.js', 'utf8'), {
        require: nombre => nombre === 'electron' ? electron : nombre === './database' ? db
            : nombre === './auth' ? { autenticar: async () => usuario } : require(nombre),
        console, __dirname, process,
    });
    await canales.get('login')({}, 'prueba', 'clave');
    const consulta = canales.get('session:get')();
    await canales.get('logout')();
    responder([[usuario]]);
    assert.equal((await consulta).usuario, null);
    assert.equal((await canales.get('session:get')()).usuario, null);
});

test('Proveedor recorre preload, IPC Main y servicio al guardar', async () => {
    const canales = new Map();
    const escrituras = [];
    const db = {
        execute: async (sql, args) => {
            if (sql.startsWith('SELECT')) return [[{ id_usuario: 1 }]];
            escrituras.push({ sql, args }); return [{ insertId: 17 }];
        },
        query: async () => [[]],
    };
    const electron = { ipcMain: { handle: (canal, fn) => canales.set(canal, fn) }, app: { whenReady: () => ({ then() {} }), on() {} } };
    vm.runInNewContext(fs.readFileSync('main.js', 'utf8'), {
        require: nombre => nombre === 'electron' ? electron : nombre === './database' ? db
            : nombre === './auth' ? { autenticar: async () => ({ id_usuario: 1 }) } : require(nombre),
        console, __dirname, process,
    });
    let api;
    vm.runInNewContext(fs.readFileSync('puente.js', 'utf8'), {
        require: () => ({ contextBridge: { exposeInMainWorld: (nombre, valor) => { if (nombre === 'farmacia') api = valor; } },
            ipcRenderer: { invoke: async (canal, datos) => {
                assert(canales.has(canal), `Falta handler ${canal}`);
                return canales.get(canal)({}, datos);
            } },
        }),
    });
    await api.iniciarSesion('prueba', 'clave');
    const respuesta = await api.guardarProveedor({ nombre: 'Proveedor IPC', telefono: '9999-9999', correo: 'ipc@example.com' });
    assert.equal(respuesta.datos.id_distribuidor, 17);
    assert.equal(escrituras[0].args[0], 'Proveedor IPC');
    await api.listarProveedores();
});

test('Preload explica cómo recuperar una instancia con handlers antiguos', async () => {
    let api;
    vm.runInNewContext(fs.readFileSync('puente.js', 'utf8'), {
        require: () => ({ contextBridge: { exposeInMainWorld: (nombre, valor) => { if (nombre === 'farmacia') api = valor; } },
            ipcRenderer: { invoke: async () => { throw new Error("No handler registered for 'proveedores:guardar'"); } },
        }),
    });
    assert.match((await api.guardarProveedor({})).error, /npm start/);
});
test('Ventas y Medicamentos rechazan sesiones inexistentes o desactivadas', async () => {
    const db = { execute: async () => [[]] };
    for (const servicio of [ventas, medicamentos]) {
        for (const operacion of Object.values(servicio)) {
            await assert.rejects(operacion(db, null), /sesión/);
            await assert.rejects(operacion(db, { id_usuario: 1 }), /activa/);
        }
    }
});
test('Los reportes rechazan fechas inexistentes y admiten el día bisiesto', async () => {
    let consultasReporte = 0;
    const db = { execute: async sql => {
        if (sql.includes('FROM usuarios')) return [[{ id_usuario: 1 }]];
        consultasReporte++;
        return [[]];
    } };
    for (const reporte of [ventas.reporte, medicamentos.reporteVencimientos]) {
        await assert.rejects(reporte(db, { id_usuario: 1 }, { desde: '2026-02-30', hasta: '2026-03-01' }), /válid/);
    }
    assert.equal(consultasReporte, 0);
    for (const reporte of [ventas.reporte, medicamentos.reporteVencimientos]) {
        await reporte(db, { id_usuario: 1 }, { desde: '2024-02-29', hasta: '2024-02-29' });
    }
    assert.equal(consultasReporte, 2);
});
test('Editar medicamento valida los campos antes de escribir', async () => {
    let consultas = 0;
    const db = { execute: async () => { consultas++; return [[{ id_usuario: 1 }]]; } };
    for (const datos of [null, { id: 0 }, { id: 1, nombre: '' }, { id: 1, nombre: 'Prueba', restriccion: 'Otra' }]) {
        await assert.rejects(medicamentos.actualizar(db, { id_usuario: 1 }, datos));
    }
    assert.equal(consultas, 4);
});


test('Eliminar usuarios protege la sesión, los permisos y el historial de compras', async (t) => {
    const db = require('./almacenamiento-demo').crearAlmacenamientoDemo();
    t.after(() => db.cerrar());
    const admin = { id_usuario: 1 };
    for (const id of [1, 2, 3]) {
        await db.execute("INSERT INTO usuarios (nombre,apellido,nombre_usuario,contrasena,rol) VALUES ('Test','Local',?,'-',?)",
            ['test' + id, id === 1 ? 'Administrador' : 'Cajero']);
    }
    await db.execute("INSERT INTO distribuidores (nombre,telefono) VALUES ('Ejemplo','0000-0000')");
    await db.execute("INSERT INTO compras (numero_factura,id_usuario,id_distribuidor,fecha_compra,total,metodo_pago) VALUES ('TEST',2,1,'2026-10-01',10,'Efectivo')");
    await assert.rejects(usuarios.eliminar(db, admin, 1), /propia cuenta/);
    await assert.rejects(usuarios.eliminar(db, { id_usuario: 2 }, 3), /administrador activo/);
    await assert.rejects(usuarios.eliminar(db, admin, 2), /operaciones asociadas/);
    await usuarios.eliminar(db, admin, 3);
    await assert.rejects(usuarios.eliminar(db, admin, 3), /ya no existe/);
    assert.deepEqual((await usuarios.listar(db, admin)).map(u => u.id_usuario), [1, 2]);
});
