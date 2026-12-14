// Importa Electron, la base de datos y las funciones de acceso.
const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('node:path');
const modoDemo = process.argv.includes('--demo');
let db = modoDemo ? null : require('./database');
const { autenticar } = require('./auth');
const usuarios = require('./usuarios');
const compras = require('./compras-servicio');
const proveedores = require('./proveedores-servicio');
const medicamentos = require('./medicamentos-servicio');
const ventas = require('./ventas-servicios');

for (const operacion of ['cargar', 'listar', 'guardar', 'factura', 'resumen', 'reporte']) {
    ipcMain.handle(`ventas:${operacion}`, async (_evento, datos) => {
        try {
            if (operacion === 'guardar' && (!datos?.confirmacion || typeof datos.confirmacion !== 'object'))
                throw new Error('Confirma los importes de la venta antes de guardarla.');
            return { datos: await ventas[operacion](db, usuarioActivo, datos) };
        } catch (error) {
            console.error(`ventas:${operacion}`, error.code || error.message);
            return { error: error.code ? 'No se pudo procesar la venta. Revisa MySQL y ejecuta npm run migrar.' : error.message };
        }
    });
}

// Conserva el usuario conectado en memoria mientras la app permanece abierta.
let usuarioActivo = null;
let revisionSesion = 0;
function guardarPdfModulo(modulo, tipos) {
    return async (evento, datos) => {
        try {
            await require('./sesion-servicio').autorizar(db, usuarioActivo, modulo);
            const url = new URL(evento.sender.getURL());
            if (url.protocol !== 'file:' || path.resolve(require('node:url').fileURLToPath(url)) !== path.join(__dirname, modulo + '.html'))
                throw new Error('Abre el reporte desde el módulo correspondiente.');
            if (!tipos.includes(datos?.tipo)) throw new Error('Generá un reporte antes de guardarlo.');
            return { datos: await require('./reporte-pdf').guardarReportePDF({
                sender: evento.sender, ventana: BrowserWindow.fromWebContents(evento.sender), dialog,
                directorioDocumentos: app.getPath('documents'), writeFile: require('node:fs/promises').writeFile,
            }, datos) };
        } catch (error) {
            return { error: error.code ? 'No se pudo guardar el PDF. Elegí una carpeta con permiso de escritura e intentá nuevamente.' : error.message };
        }
    };
}
ipcMain.handle('compras:guardarReportePDF', guardarPdfModulo('compras', ['compras', 'lotes']));
ipcMain.handle('ventas:guardarReportePDF', guardarPdfModulo('ventas', ['ventas']));

for (const operacion of ['listar', 'guardar', 'eliminar']) {
    ipcMain.handle(`proveedores:${operacion}`, async (_evento, datos) => {
        try { return { datos: await proveedores[operacion](db, usuarioActivo, datos) }; }
        catch (error) { return { error: error.code ? 'No se pudo completar la operación de proveedores.' : error.message }; }
    });
}


// Recibe las credenciales desde el puente y valida el acceso en MySQL.
ipcMain.handle('login', async (_evento, usuario, contrasena) => {

    const revision = ++revisionSesion;
    usuarioActivo = null;

    try {

        const autenticado = await autenticar(db, usuario, contrasena);
        if (revision !== revisionSesion) return { error: 'La solicitud de inicio de sesión ya no está vigente.' };
        usuarioActivo = autenticado;

        return usuarioActivo
            ? { usuario: usuarioActivo }
            : { error: 'Usuario o contrasena incorrectos, o usuario inactivo.' };

    } catch (error) {

        console.error('Error de conexion:', error.code);

        return {
            error: 'No se pudo consultar MySQL. Revisa el servidor, la base JosueFarma y la configuración de database.js.',
        };

    }

});


// Borra la cuenta activa para cerrar la sesion.
ipcMain.handle('logout', () => {

    revisionSesion++;
    usuarioActivo = null;

});


// Recupera los datos actuales del usuario y comprueba que siga activo.
ipcMain.handle('session:get', async () => {

    if (!usuarioActivo) return { usuario: null };
    const revision = revisionSesion;

    try {

        const [filas] = await db.execute(
            "SELECT id_usuario, nombre, apellido, nombre_usuario, rol FROM usuarios WHERE id_usuario = ? AND estado = 'Activo'",
            [usuarioActivo.id_usuario],
        );

        if (revision !== revisionSesion) return { usuario: usuarioActivo };
        usuarioActivo = filas[0] || null;

        return { usuario: usuarioActivo };

    } catch {

        return {
            error: 'No se pudo recuperar la sesion. Revisa la conexion a MySQL.'
        };

    }

});


// Registra los canales de administración de usuarios.
for (const operacion of ['listar', 'guardar', 'eliminar']) {

    ipcMain.handle(`usuarios:${operacion}`, async (_evento, datos) => {

        try {

            const resultado = await usuarios[operacion](
                db,
                usuarioActivo,
                datos
            );

            return { datos: resultado };

        } catch (error) {

            return {
                error: error.code
                    ? 'No se pudo consultar MySQL. Revisa la conexion e intenta nuevamente.'
                    : error.message,
            };

        }

    });

}


// Registra los canales para compras.
for (const operacion of [
    'cargar',
    'guardar',
    'lotes',
    'editarLote',
    'reporte',
    'reporteLotes',
    'registrarMedicamento'
]) {

    ipcMain.handle(`compras:${operacion}`, async (_evento, datos) => {

        try {

            return {
                datos: await compras[operacion](
                    db,
                    usuarioActivo,
                    datos
                )
            };

        } catch (error) {

            return {
                error: error.code
                    ? `No se pudo completar la operación de compras (${error.code}). Revisa la conexión y ejecuta npm run migrar si la base está desactualizada.`
                    : error.message
            };

        }

    });

}


// Registra los canales del modulo de medicamentos.
for (const operacion of [
    'listar',
    'lotes',
    'actualizar'
]) {

    ipcMain.handle(`medicamentos:${operacion}`, async (_evento, datos) => {

        try {

            return {
                datos: await medicamentos[operacion](
                    db,
                    usuarioActivo,
                    datos
                )
            };

        } catch (error) {

            return {
                error: error.message
            };

        }

    });

}


function crearVentana() {

    const ventana = new BrowserWindow({

        width: 1100,
        height: 760,
        minWidth: 720,
        minHeight: 560,

        autoHideMenuBar: true,

        title: 'Farmacia Josue',
        icon: path.join(__dirname, 'assets', 'logo-farmajosue.png'),

        webPreferences: {

            preload: path.join(__dirname, 'puente.js'),
            ...(modoDemo ? { partition: 'farmacia-demo', additionalArguments: ['--farmacia-demo'] } : {}),

            nodeIntegration: false,

            contextIsolation: true,

        },

    });


    ventana.loadFile('index.html');

    ventana.webContents.setWindowOpenHandler(() => ({
        action: 'deny'
    }));

}


// Inicia la ventana cuando Electron esta listo.
app.whenReady().then(async () => {

    if (modoDemo) {
        try {
            db = await require('./farmacia-demo').crearFarmaciaDemo();
        } catch (error) {
            console.error('Error al preparar la demostración:', error);
            dialog.showErrorBox('FarmaJosué Demo', 'No se pudieron preparar los datos de demostración.');
            app.quit();
            return;
        }
    }

    crearVentana();

    app.on('activate', () => {

        if (BrowserWindow.getAllWindows().length === 0)
            crearVentana();

    });

});

if (modoDemo) app.once('will-quit', () => db?.cerrar());


// Cierra el programa al cerrar todas las ventanas.
app.on('window-all-closed', () => {

    if (process.platform !== 'darwin')
        app.quit();

});

ipcMain.handle('medicamentos:reporteVencimientos', async (_evento, datos) => {
    try {
        return { datos: await medicamentos.reporteVencimientos(db, usuarioActivo, datos) };
    } catch (error) {
        return { error: error.message };
    }
});
ipcMain.handle('medicamentos:reportePdf', guardarPdfModulo('medicamentos', ['vencimientos']));

