(function () {
  'use strict';

  function boot() {
    window.SolarisRace.init();
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
}());
