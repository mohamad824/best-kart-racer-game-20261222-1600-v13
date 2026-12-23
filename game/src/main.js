(function () {
  'use strict';

  window.Solaris = window.Solaris || {};

  function bootGame() {
    var loading = document.getElementById('loading');

    try {
      window.Solaris.Race.boot();
      document.body.classList.add('ready');
      if (loading) {
        loading.remove();
      }
      window.__solarisBooted = true;
    } catch (error) {
      if (loading) {
        loading.textContent = 'The race could not start. Please reload the page.';
      }
      console.error('Solaris Skyline GP could not start.', error);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootGame, { once: true });
  } else {
    bootGame();
  }
}());
