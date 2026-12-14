const { DatabaseSync } = require('node:sqlite');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { limitesFechasLote } = require('./fechas-lote');

function crearAlmacenamientoDemo() {
    const memoria = new DatabaseSync(':memory:');
    // Reutiliza la estructura de tablas, sin ejecutar la instalación ni sus datos iniciales.
    const instalacion = readFileSync(path.join(__dirname, 'JosueFarma.sql'), 'utf8');
    const esquema = instalacion.slice(instalacion.indexOf('CREATE TABLE usuarios'), instalacion.indexOf('-- 5. DATOS INICIALES'))
        .replace(/INT AUTO_INCREMENT PRIMARY KEY/g, 'INTEGER PRIMARY KEY AUTOINCREMENT')
        .replace(/ENUM\(([^)]+)\)/g, 'TEXT')
        .replace(/VARCHAR\(\d+\)/g, 'TEXT COLLATE NOCASE')
        .replace(/UNIQUE KEY \w+ \(/g, 'UNIQUE (')
        .replace(/\) ENGINE=InnoDB/g, ')')
        .replace(/DEFAULT CURRENT_TIMESTAMP/g, "DEFAULT (datetime('now', 'localtime'))");
    memoria.exec(esquema);
    memoria.function('CURDATE', () => limitesFechasLote().hoy);
    memoria.function('NOW', () => memoria.prepare("SELECT datetime('now', 'localtime') AS fecha").get().fecha);

    function ejecutar(sql, parametros = []) {
        // Adapta las extensiones de MySQL usadas por los servicios de la aplicación.
        if (sql.includes('information_schema.TABLES')) {
            sql = "SELECT COALESCE((SELECT seq FROM sqlite_sequence WHERE name = 'compras'), 0) + 1 AS siguiente";
        } else if (sql.includes('LAST_INSERT_ID(id_cliente)')) {
            sql = 'INSERT INTO clientes (dni) VALUES (?) ON CONFLICT(dni) DO UPDATE SET dni = excluded.dni RETURNING id_cliente';
            const { id_cliente } = memoria.prepare(sql).get(...parametros);
            return [{ insertId: id_cliente, affectedRows: 1 }];
        } else {
            sql = sql.replace(/ FOR UPDATE\b/g, '')
                .replace(/DATE_ADD\(\?, INTERVAL 1 DAY\)/g, "date(?, '+1 day')")
                .replace(/DATE_FORMAT\(([^,]+), '(%Y-%m-%d(?: %H:%i:%s)?)'\)/g,
                    (_, campo, formato) => `strftime('${formato.replace('%i', '%M').replace('%s', '%S')}', ${campo})`)
                .replace(/\bIF\(/g, 'IIF(')
                .replace(/ON DUPLICATE KEY UPDATE/g, 'ON CONFLICT(id_medicamento, nombre_presentacion, id_lote) DO UPDATE SET')
                .replace(/= VALUES\((\w+)\)/g, '= excluded.$1');
        }
        try {
            const consulta = memoria.prepare(sql);
            if (/^\s*SELECT\b/i.test(sql)) return [consulta.all(...parametros)];
            const { changes, lastInsertRowid } = consulta.run(...parametros);
            return [{ affectedRows: changes, insertId: lastInsertRowid }];
        } catch (error) {
            if (error.errcode === 2067) error.code = 'ER_DUP_ENTRY';
            if (error.errcode === 787 || error.errcode === 1811) error.code = 'ER_ROW_IS_REFERENCED_2';
            throw error;
        }
    }

    // Una transacción mantiene el uso exclusivo del almacenamiento hasta liberar la conexión.
    let cola = Promise.resolve();
    async function reservar() {
        const anterior = cola;
        let liberar;
        cola = new Promise(resolve => { liberar = resolve; });
        await anterior;
        return liberar;
    }
    async function consultar(sql, parametros) {
        const liberar = await reservar();
        try { return ejecutar(sql, parametros); }
        finally { liberar(); }
    }
    return {
        execute: consultar,
        query: consultar,
        async getConnection() {
            const liberar = await reservar();
            return {
                execute: async (sql, parametros) => ejecutar(sql, parametros),
                beginTransaction: async () => memoria.exec('BEGIN'),
                commit: async () => memoria.exec('COMMIT'),
                rollback: async () => memoria.exec('ROLLBACK'),
                release: liberar,
            };
        },
        cerrar: () => memoria.close(),
    };
}

module.exports = { crearAlmacenamientoDemo };

