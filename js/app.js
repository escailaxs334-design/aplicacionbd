/**
 * Punto de entrada de la aplicación.
 * Inicializa la base de datos SQLite (sql.js + IndexedDB) y arranca el patrón MVC.
 */
document.addEventListener('DOMContentLoaded', async () => {
  const vista = new Vista();
  const database = new Database();

  try {
    await database.inicializar();

    const modelo = new Modelo(database);
    const controlador = new Controlador(modelo, vista);
    controlador.iniciar();

    // Exponer referencia controlada para depuración en consola si se necesita
    window.appGestorSQL = { database, modelo, vista, controlador };
  } catch (error) {
    console.error('Error crítico al inicializar la aplicación:', error);
    vista.mostrarErrorCarga(
      error && error.message
        ? error.message
        : 'No se pudo inicializar el motor SQLite WebAssembly.'
    );
  }
});
