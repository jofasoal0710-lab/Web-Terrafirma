/* Terrafirma · arranque: marca <html> con la clase «js» antes del primer pintado.
   Los estilos de css/styles.css muestran el configurador, «Mi lista» y el asistente solo con esta clase
   (sin JavaScript se muestran el catálogo, los kits y el formulario). Va en <head>, síncrono y sin defer,
   y es un archivo aparte (no un <script> en línea) para que la Content-Security-Policy no necesite 'unsafe-inline'. */
document.documentElement.classList.add('js');
