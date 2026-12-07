const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();

const app = express();
app.use(cors());
app.use(express.json());

const db = new sqlite3.Database('./prestamos.db');
const CATALOGO_URL = 'http://localhost:3001/api/libros';

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS prestamos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id INTEGER,
    usuario_nombre TEXT,
    libro_id INTEGER,
    libro_titulo TEXT,
    estado TEXT,
    fecha_solicitud TEXT
  )`);
});

app.post('/api/prestamos', (req, res) => {
  const { usuario_id, usuario_nombre, libro_id, libro_titulo } = req.body;
  const fecha = new Date().toLocaleDateString();
  db.run(
    "INSERT INTO prestamos (usuario_id, usuario_nombre, libro_id, libro_titulo, estado, fecha_solicitud) VALUES (?, ?, ?, ?, 'pendiente', ?)",
    [usuario_id, usuario_nombre, libro_id, libro_titulo, fecha],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id: this.lastID, estado: 'pendiente' });
    }
  );
});

app.get('/api/prestamos', (req, res) => {
  const { usuario_id } = req.query;
  const sql = usuario_id 
    ? "SELECT * FROM prestamos WHERE usuario_id = ? ORDER BY id DESC"
    : "SELECT * FROM prestamos ORDER BY id DESC";
  const params = usuario_id ? [usuario_id] : [];

  db.all(sql, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.patch('/api/prestamos/:id/estado', async (req, res) => {
  const { estado } = req.body;
  const prestamoId = req.params.id;

  db.get("SELECT * FROM prestamos WHERE id = ?", [prestamoId], async (err, prestamo) => {
    if (!prestamo) return res.status(404).json({ error: 'Prestamo no encontrado' });

    try {
      if (estado === 'aprobado' && prestamo.estado === 'pendiente') {
        const resp = await fetch(`${CATALOGO_URL}/${prestamo.libro_id}/stock`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cambio: -1 })
        });
        if (!resp.ok) {
          const errorData = await resp.json();
          return res.status(400).json({ error: errorData.error || 'No se pudo descontar stock' });
        }
      } else if (estado === 'devuelto' && prestamo.estado === 'aprobado') {
        await fetch(`${CATALOGO_URL}/${prestamo.libro_id}/stock`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cambio: 1 })
        });
      }

      db.run("UPDATE prestamos SET estado = ? WHERE id = ?", [estado, prestamoId], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ id: prestamoId, estado });
      });
    } catch (error) {
      res.status(500).json({ error: 'Error de comunicacion con el microservicio de catalogo' });
    }
  });
});

app.listen(3002, () => console.log('Microservicio Prestamos corriendo en http://localhost:3002'));
