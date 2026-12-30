(() => {
  const keys = ['vitairos-m-sandbox-profesional-v1', 'vitairos-m-sandbox-persona-v1', 'vitairos-m-sandbox-voz'];
  const restart = () => window.location.replace(window.location.pathname);
  document.getElementById('reset-demo').addEventListener('click', () => {
    if (!window.confirm('¿Borrar los datos de prueba de las tres demos en este navegador?')) return;
    try {
      keys.forEach(key => localStorage.removeItem(key));
    } catch {
      window.alert('El navegador impidió borrar los registros. Revisa los permisos de almacenamiento del sitio.');
      return;
    }
    restart();
  });
  window.addEventListener('storage', event => {
    if (keys.includes(event.key) && event.newValue === null) restart();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) window.location.reload();
  });
})();
