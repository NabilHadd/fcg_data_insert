const test = require('node:test');
const assert = require('node:assert/strict');
const { semestreDe, rutValido, aTimestampUtc } = require('../src/reglas');
const { validar } = require('../src/lectura');
const { leerOpciones } = require('../src/opciones');
const { prefijoSalida } = require('../src/reporte');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

test('el semestre se calcula con la fecha de Chile', () => {
  const s = (f) => semestreDe(new Date(f));
  assert.deepEqual(s('2024-06-30T23:30:00-04:00'), { year: 2024, semestre: 'PRIMER_SEMESTRE' });
  assert.deepEqual(s('2024-07-01T00:30:00-04:00'), { year: 2024, semestre: 'SEGUNDO_SEMESTRE' });
  assert.deepEqual(s('2023-12-31T23:00:00-03:00'), { year: 2023, semestre: 'SEGUNDO_SEMESTRE' });
});

test('valida el dígito verificador', () => {
  assert.ok(rutValido('11111111-1'));
  assert.ok(!rutValido('11111111-2'));
  assert.ok(!rutValido('11.111.111-1'));
  assert.ok(!rutValido(null));
});

test('convierte la fecha a UTC', () => {
  assert.equal(aTimestampUtc(new Date('2022-10-06T10:00:00-03:00')), '2022-10-06 13:00:00.000');
});

const ejemplo = (cambios = {}) => ({
  becario: { rut: '11111111-1', gen: 12 },
  entrevistas: [
    {
      id_local: 'E1',
      integridad: 'completa',
      fecha_hora: '2024-04-15T10:00:00-04:00',
      duracion_s: 3600,
      rut_entrevistador: '22222222-2',
      resumen: 'r',
      comentario: 'c',
      ...cambios,
    },
  ],
});
const errores = (cambios) => validar(ejemplo(cambios), '11111111-1.json', 'G12');

test('acepta un JSON correcto y detecta los defectuosos', () => {
  assert.deepEqual(errores(), []);
  assert.match(errores({ fecha_hora: '2024-04-15T10:00:00' })[0], /zona horaria/);
  assert.match(errores({ comentario: ' ' })[0], /comentario vacío/);
  assert.match(errores({ integridad: 'otra' })[0], /integridad/);
  assert.deepEqual(errores({ integridad: 'incompleta', fecha_hora: null }), []);
  assert.match(validar(ejemplo(), '11111111-1.json', 'G13')[0], /no de G13/);
  assert.match(validar(ejemplo(), 'otro.json', 'G12')[0], /no coincide/);
});

test('la línea de comandos manda sobre la configuración', () => {
  const config = { generacion: 'G12', incluirDudosas: true };
  assert.equal(leerOpciones([], config).ejecutar, false);
  assert.equal(leerOpciones([], config).incluirDudosas, true);
  assert.equal(leerOpciones(['--sin-dudosas'], config).incluirDudosas, false);
  assert.throws(() => leerOpciones(['--ejecuta'], config), /desconocida/);
  assert.throws(() => leerOpciones(['--generacion', '../x'], config), /inválida/);
});

test('dos cargas seguidas no comparten archivos de salida', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carga-'));
  try {
    const nombres = [1, 2, 3].map(() => prefijoSalida(dir, 'carga'));
    assert.equal(new Set(nombres).size, 3);
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
});
