const fs = require('node:fs');
const path = require('node:path');

const COLUMNAS = ['tipo', 'archivo', 'rut', 'becario', 'id_local', 'fecha_hora', 'motivo'];

const celda = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

// Separador ";" y BOM para que Excel en español lo abra con tildes y columnas.
function escribirCsv(archivo, filas) {
  const lineas = [COLUMNAS, ...filas.map((f) => COLUMNAS.map((c) => f[c]))];
  const csv = '﻿' + lineas.map((l) => l.map(celda).join(';')).join('\r\n') + '\r\n';
  fs.writeFileSync(archivo, csv, { mode: 0o600 });
}

function escribirJson(archivo, datos) {
  fs.writeFileSync(archivo, JSON.stringify(datos, null, 2) + '\n', { mode: 0o600 });
}

// Nunca reutiliza un nombre: pisar un *_insertados.json dejaría una carga sin
// forma de deshacerse.
function prefijoSalida(carpeta, modo) {
  fs.mkdirSync(carpeta, { recursive: true });
  const marca = new Date().toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-');
  for (let n = 1; ; n++) {
    const prefijo = path.join(carpeta, `${marca}${n > 1 ? `-${n}` : ''}_${modo}`);
    try {
      fs.writeFileSync(`${prefijo}_reporte.csv`, '', { flag: 'wx', mode: 0o600 });
      return prefijo;
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
    }
  }
}

module.exports = { escribirCsv, escribirJson, prefijoSalida };
