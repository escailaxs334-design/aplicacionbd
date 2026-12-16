/**
 * Capa de acceso y persistencia de la base de datos SQLite (sql.js + IndexedDB).
 * Compatible con apertura directa mediante doble clic (protocolo file://).
 */
class Database {
  constructor() {
    this.SQL = null;
    this.db = null;

    // Versión fija de sql.js en CDN para garantizar la carga del archivo .wasm
    this.SQL_JS_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.3';

    // Configuración de IndexedDB
    this.IDB_NOMBRE = 'GestionComercialSQLite_IDB';
    this.IDB_VERSION = 1;
    this.IDB_STORE = 'base_datos';
    this.IDB_CLAVE = 'sqlite_binario';

    // Respaldo por si un entorno restringe IndexedDB en file://
    this.LS_CLAVE = 'GestionComercialSQLite_Backup';
    this.modoPersistencia = 'IndexedDB';
  }

  /**
   * Inicializa sql.js (WebAssembly), recupera la BD desde IndexedDB y asegura el esquema.
   */
  async inicializar() {
    if (typeof window.initSqlJs !== 'function') {
      throw new Error(
        'No se pudo cargar la librería sql.js desde la CDN. Verifica tu conexión a Internet.'
      );
    }

    this.SQL = await window.initSqlJs({
      locateFile: (archivo) => `${this.SQL_JS_CDN}/${archivo}`
    });

    const bytesGuardados = await this.cargarDesdeAlmacenamiento();

    if (bytesGuardados && bytesGuardados.length > 0) {
      this.abrirConexion(bytesGuardados);
    } else {
      this.abrirConexion(null);
    }

    this.crearEsquema();
    await this.guardarEnAlmacenamiento();
  }

  /**
   * Crea o restaura la instancia de conexión SQLite y activa PRAGMA foreign_keys = ON.
   * @param {Uint8Array|null} datosBinarios
   */
  abrirConexion(datosBinarios) {
    if (this.db) {
      try {
        this.db.close();
      } catch (_) {
        // Ignorar si ya estaba cerrada
      }
    }

    this.db = datosBinarios
      ? new this.SQL.Database(datosBinarios)
      : new this.SQL.Database();

    this.activarClavesForaneas();
  }

  /**
   * Activa la comprobación estricta de claves ajenas en la conexión SQLite actual.
   */
  activarClavesForaneas() {
    if (!this.db) {
      throw new Error('La conexión con la base de datos no está inicializada.');
    }
    this.db.run('PRAGMA foreign_keys = ON;');
  }

  /**
   * Crea las tablas originales adaptadas a SQLite respetando claves, tipos y restricciones.
   */
  crearEsquema() {
    this.activarClavesForaneas();

    const ddl = `
      CREATE TABLE IF NOT EXISTS clientes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        correo_electronico TEXT UNIQUE NOT NULL,
        telefono TEXT
      );

      CREATE TABLE IF NOT EXISTS proveedores (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        telefono TEXT
      );

      CREATE TABLE IF NOT EXISTS productos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        precio NUMERIC(10, 2) NOT NULL CHECK (precio >= 0),
        unidades_disponibles INTEGER NOT NULL CHECK (unidades_disponibles >= 0),
        proveedor_id INTEGER NOT NULL,
        FOREIGN KEY (proveedor_id) REFERENCES proveedores (id) ON DELETE RESTRICT
      );

      CREATE TABLE IF NOT EXISTS ventas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        fecha_venta TIMESTAMP NOT NULL,
        cliente_id INTEGER NOT NULL,
        producto_id INTEGER NOT NULL,
        cantidad INTEGER NOT NULL CHECK (cantidad > 0),
        precio_unitario NUMERIC(10, 2) NOT NULL CHECK (precio_unitario >= 0),
        FOREIGN KEY (cliente_id) REFERENCES clientes (id) ON DELETE RESTRICT,
        FOREIGN KEY (producto_id) REFERENCES productos (id) ON DELETE RESTRICT
      );
    `;

    this.db.run(ddl);
  }

  /**
   * Ejecuta una consulta SELECT parametrizada y devuelve un array de objetos.
   * @param {string} sql
   * @param {Array} params
   * @returns {Array<Object>}
   */
  consultar(sql, params = []) {
    this.activarClavesForaneas();
    const stmt = this.db.prepare(sql);
    const resultados = [];

    try {
      stmt.bind(params);
      while (stmt.step()) {
        resultados.push(stmt.getAsObject());
      }
    } finally {
      stmt.free();
    }

    return resultados;
  }

  /**
   * Ejecuta una consulta SELECT y devuelve la primera fila o null.
   * @param {string} sql
   * @param {Array} params
   * @returns {Object|null}
   */
  consultarUno(sql, params = []) {
    const filas = this.consultar(sql, params);
    return filas.length > 0 ? filas[0] : null;
  }

  /**
   * Ejecuta una sentencia INSERT, UPDATE o DELETE parametrizada y persiste en IndexedDB.
   * @param {string} sql
   * @param {Array} params
   * @returns {Promise<{cambios: number, ultimoId: number|null}>}
   */
  async ejecutar(sql, params = []) {
    this.activarClavesForaneas();

    const stmt = this.db.prepare(sql);
    try {
      stmt.run(params);
    } catch (error) {
      throw new Error(this.traducirErrorSQL(error));
    } finally {
      stmt.free();
    }

    const cambios = this.db.getRowsModified();
    const filaId = this.consultarUno('SELECT last_insert_rowid() AS id');
    const ultimoId = filaId ? Number(filaId.id) : null;

    await this.guardarEnAlmacenamiento();

    return { cambios, ultimoId };
  }

  /**
   * Ejecuta un bloque de operaciones dentro de una transacción atómica y persiste al finalizar.
   * @param {Function} callback Función síncrona que recibe métodos internos sin persistir cada paso
   */
  async ejecutarTransaccion(callback) {
    this.activarClavesForaneas();
    this.db.run('BEGIN TRANSACTION;');

    const ejecutorInterno = (sql, params = []) => {
      const stmt = this.db.prepare(sql);
      try {
        stmt.run(params);
      } finally {
        stmt.free();
      }
      const filaId = this.consultarUno('SELECT last_insert_rowid() AS id');
      return filaId ? Number(filaId.id) : null;
    };

    try {
      const resultado = callback(ejecutorInterno);
      this.db.run('COMMIT;');
      await this.guardarEnAlmacenamiento();
      return resultado;
    } catch (error) {
      try {
        this.db.run('ROLLBACK;');
      } catch (_) {
        // Ignorar si no había transacción activa
      }
      throw new Error(this.traducirErrorSQL(error));
    }
  }

  /**
   * Vacía por completo la base de datos manteniendo la estructura exacta de las 4 tablas.
   */
  async reiniciarBaseDeDatos() {
    this.abrirConexion(null);
    this.crearEsquema();
    await this.guardarEnAlmacenamiento();
  }

  /**
   * Exporta la base de datos SQLite actual como un Blob descargable.
   * @returns {Blob}
   */
  exportarComoBlob() {
    const datos = this.db.export();
    return new Blob([datos], { type: 'application/x-sqlite3' });
  }

  /**
   * Traduce mensajes técnicos de SQLite a mensajes claros en español.
   * @param {Error} error
   * @returns {string}
   */
  traducirErrorSQL(error) {
    const msg = String(error && error.message ? error.message : error);

    if (msg.includes('UNIQUE constraint failed: clientes.correo_electronico')) {
      return 'Ya existe un cliente registrado con ese correo electrónico.';
    }
    if (msg.includes('UNIQUE constraint failed')) {
      return 'Ya existe un registro con ese valor único.';
    }
    if (msg.includes('FOREIGN KEY constraint failed')) {
      return 'Operación denegada por integridad referencial: el registro está vinculado a otros datos o la referencia seleccionada no existe.';
    }
    if (msg.includes('CHECK constraint failed')) {
      if (msg.includes('precio_unitario')) {
        return 'El precio unitario debe ser mayor o igual a 0.';
      }
      if (msg.includes('precio')) {
        return 'El precio del producto debe ser mayor o igual a 0.';
      }
      if (msg.includes('unidades_disponibles')) {
        return 'Las unidades disponibles deben ser un número mayor o igual a 0.';
      }
      if (msg.includes('cantidad')) {
        return 'La cantidad de la venta debe ser mayor que 0.';
      }
      return 'Uno de los valores incumple las restricciones de validación de la base de datos.';
    }
    if (msg.includes('NOT NULL constraint failed')) {
      return 'Faltan campos obligatorios por completar.';
    }

    return `Error en la base de datos: ${msg}`;
  }

  /* ========================================================================
     Persistencia en IndexedDB (con respaldo automático si el navegador lo bloquea)
     ======================================================================== */

  abrirIndexedDB() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error('IndexedDB no está disponible en este navegador.'));
        return;
      }

      const peticion = window.indexedDB.open(this.IDB_NOMBRE, this.IDB_VERSION);

      peticion.onupgradeneeded = (evento) => {
        const idb = evento.target.result;
        if (!idb.objectStoreNames.contains(this.IDB_STORE)) {
          idb.createObjectStore(this.IDB_STORE);
        }
      };

      peticion.onsuccess = () => resolve(peticion.result);
      peticion.onerror = () => reject(peticion.error || new Error('Error al abrir IndexedDB.'));
    });
  }

  async cargarDesdeAlmacenamiento() {
    try {
      const idb = await this.abrirIndexedDB();
      const datos = await new Promise((resolve, reject) => {
        const tx = idb.transaction(this.IDB_STORE, 'readonly');
        const store = tx.objectStore(this.IDB_STORE);
        const req = store.get(this.IDB_CLAVE);

        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
        tx.oncomplete = () => idb.close();
      });

      this.modoPersistencia = 'IndexedDB';

      if (datos instanceof Uint8Array) {
        return datos;
      }
      if (datos instanceof ArrayBuffer) {
        return new Uint8Array(datos);
      }
      if (Array.isArray(datos)) {
        return new Uint8Array(datos);
      }
      return null;
    } catch (errorIdb) {
      // Respaldo transparente si el navegador restringe IndexedDB en file://
      try {
        const base64 = window.localStorage.getItem(this.LS_CLAVE);
        this.modoPersistencia = 'localStorage (respaldo)';
        if (!base64) return null;
        return this.base64AUint8Array(base64);
      } catch (_) {
        this.modoPersistencia = 'Solo memoria';
        console.warn('No se pudo acceder a IndexedDB ni a localStorage:', errorIdb);
        return null;
      }
    }
  }

  async guardarEnAlmacenamiento() {
    const bytes = this.db.export();

    try {
      const idb = await this.abrirIndexedDB();
      await new Promise((resolve, reject) => {
        const tx = idb.transaction(this.IDB_STORE, 'readwrite');
        const store = tx.objectStore(this.IDB_STORE);
        const req = store.put(bytes, this.IDB_CLAVE);

        req.onerror = () => reject(req.error);
        tx.oncomplete = () => {
          idb.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      });
      this.modoPersistencia = 'IndexedDB';
    } catch (errorIdb) {
      try {
        window.localStorage.setItem(this.LS_CLAVE, this.uint8ArrayABase64(bytes));
        this.modoPersistencia = 'localStorage (respaldo)';
      } catch (_) {
        this.modoPersistencia = 'Solo memoria';
        console.warn('Error al guardar en IndexedDB y localStorage:', errorIdb);
      }
    }
  }

  uint8ArrayABase64(bytes) {
    let binario = '';
    const bloque = 0x8000;
    for (let i = 0; i < bytes.length; i += bloque) {
      binario += String.fromCharCode.apply(null, bytes.subarray(i, i + bloque));
    }
    return window.btoa(binario);
  }

  base64AUint8Array(base64) {
    const binario = window.atob(base64);
    const bytes = new Uint8Array(binario.length);
    for (let i = 0; i < binario.length; i++) {
      bytes[i] = binario.charCodeAt(i);
    }
    return bytes;
  }
}
