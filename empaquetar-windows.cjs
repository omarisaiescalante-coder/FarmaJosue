const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

if (process.platform !== 'win32') {
    throw new Error('Ejecuta este comando en Windows.');
}

const proyecto = __dirname;
const paquete = require('./package.json');
const { packages } = require('./package-lock.json');
const electronExe = require('electron');
const salida = path.join(proyecto, 'dist');
fs.mkdirSync(salida, { recursive: true });
const compilacion = fs.mkdtempSync(path.join(salida, 'windows-'));
const entrega = path.join(compilacion, 'FarmaJosue');
const programa = path.join(entrega, 'resources', 'app');

fs.cpSync(path.dirname(electronExe), entrega, {
    recursive: true,
    filter: (origen) => !['debug.log', 'default_app.asar'].includes(path.basename(origen)),
});
fs.renameSync(path.join(entrega, 'electron.exe'), path.join(entrega, 'FarmaJosue.exe'));
const icono = spawnSync('powershell.exe', [
    '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
    '-File', path.join(proyecto, 'icono-windows.ps1'),
    '-Ejecutable', path.join(entrega, 'FarmaJosue.exe'),
    '-Logo', path.join(proyecto, 'assets', 'logo-farmajosue.png'),
], { stdio: 'inherit' });
if (icono.error) throw icono.error;
if (icono.status !== 0) throw new Error('No se pudo incorporar el logo al ejecutable.');
fs.mkdirSync(programa, { recursive: true });

const herramientas = new Set(['actualizar-esquema.js', 'limpiar-esquema.js', 'migrar-empaques.js']);
for (const archivo of fs.readdirSync(proyecto, { withFileTypes: true })) {
    if (archivo.isFile() && /\.(js|html|css|png)$/i.test(archivo.name) && !herramientas.has(archivo.name)) {
        fs.copyFileSync(path.join(proyecto, archivo.name), path.join(programa, archivo.name));
    }
}
fs.cpSync(path.join(proyecto, 'assets'), path.join(programa, 'assets'), {
    recursive: true,
    filter: (origen) => !path.basename(origen).startsWith('.'),
});
fs.writeFileSync(path.join(programa, 'package.json'), JSON.stringify({
    name: paquete.name,
    productName: 'FarmaJosué',
    version: paquete.version,
    main: paquete.main,
}, null, 2));

for (const [ruta, dependencia] of Object.entries(packages)) {
    if (!ruta || dependencia.dev) continue;
    const destino = path.join(programa, ruta);
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.cpSync(path.join(proyecto, ruta), destino, {
        recursive: true,
        filter: (origen) => origen === path.join(proyecto, ruta) || path.basename(origen) !== 'node_modules',
    });
}

for (const archivo of ['MANUAL-USUARIO.md', 'JosueFarma.sql', 'ENTREGA-WINDOWS.md', 'Crear acceso directo.cmd']) {
    fs.copyFileSync(path.join(proyecto, archivo), path.join(entrega, archivo));
}

const zip = `FarmaJosue-${paquete.version}-Windows-${process.arch}.zip`;
const resultado = spawnSync('tar.exe', ['-a', '-cf', zip, 'FarmaJosue'], {
    cwd: compilacion,
    stdio: 'inherit',
});
if (resultado.error) throw resultado.error;
if (resultado.status !== 0) throw new Error('No se pudo comprimir la entrega.');
console.log(path.join(compilacion, zip));

