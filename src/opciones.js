const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..');

const AYUDA = `Uso: node src/main.js [opciones]

  --generacion GXX     Generación a cargar
  --incluir-dudosas    Carga también las entrevistas dudosas
  --sin-dudosas        No carga las dudosas
  --ejecutar           Escribe en la base. Sin esta opción solo simula.
  --ayuda              Muestra este texto

Los valores por defecto están en config/carga.config.json.`;

// La línea de comandos tiene prioridad sobre el archivo de configuración.
// `ejecutar` solo existe como opción explícita: no se puede dejar activado.
function leerOpciones(args, config = leerConfig()) {
  const op = {
    generacion: config.generacion,
    incluirDudosas: config.incluirDudosas ?? false,
    ejecutar: false,
    ayuda: false,
  };
  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--generacion':
        op.generacion = args[++i];
        break;
      case '--incluir-dudosas':
        op.incluirDudosas = true;
        break;
      case '--sin-dudosas':
        op.incluirDudosas = false;
        break;
      case '--ejecutar':
        op.ejecutar = true;
        break;
      case '--ayuda':
        op.ayuda = true;
        break;
      default:
        throw new Error(`Opción desconocida: ${args[i]}\n\n${AYUDA}`);
    }
  }
  if (!/^G\d{2}$/.test(op.generacion ?? '')) {
    throw new Error(`Generación inválida: ${op.generacion}. Ejemplo: G12`);
  }
  if (typeof op.incluirDudosas !== 'boolean') {
    throw new Error('incluirDudosas debe ser true o false');
  }
  return op;
}

function leerConfig() {
  return JSON.parse(
    fs.readFileSync(path.join(RAIZ, 'config', 'carga.config.json'), 'utf8'),
  );
}

module.exports = { RAIZ, AYUDA, leerOpciones };
