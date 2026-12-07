const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();

const app = express();
app.use(cors());
app.use(express.json());

const db = new sqlite3.Database('./catalogo.db');

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT,
    email TEXT UNIQUE,
    password TEXT,
    rol TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS libros (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    titulo TEXT,
    autor TEXT,
    isbn TEXT,
    stock INTEGER
  )`);

  db.run(`INSERT OR IGNORE INTO usuarios (id, nombre, email, password, rol) VALUES 
    (1, 'Ana Estudiante', 'estudiante@uni.edu', '1234', 'estudiante'),
    (2, 'Carlos Bibliotecario', 'admin@uni.edu', '1234', 'bibliotecario')`);

  db.get("SELECT COUNT(*) as count FROM libros", (err, row) => {
    if (row && row.count === 0) {
      db.run(`INSERT INTO libros (titulo, autor, isbn, stock) VALUES 
        ('Clean Code', 'Robert C. Martin', '978-0132350884', 3),
        ('Sistemas Distribuidos', 'Andrew S. Tanenbaum', '978-9702612803', 2),
        ('Base de Datos Relacionales', 'Abraham Silberschatz', '978-8448190330', 1)`);
    }
  });
});

app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  db.get("SELECT id, nombre, email, rol FROM usuarios WHERE email = ? AND password = ?", [email, password], (err, user) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!user) return res.status(401).json({ error: 'Credenciales invalidas' });
    res.json(user);
  });
});

app.get('/api/libros', (req, res) => {
  const q = req.query.q ? `%${req.query.q}%` : '%';
  db.all("SELECT * FROM libros WHERE titulo LIKE ? OR autor LIKE ?", [q, q], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/libros', (req, res) => {
  const { titulo, autor, isbn, stock } = req.body;
  db.run("INSERT INTO libros (titulo, autor, isbn, stock) VALUES (?, ?, ?, ?)", [titulo, autor, isbn, stock], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ id: this.lastID, titulo, autor, isbn, stock });
  });
});

app.put('/api/libros/:id', (req, res) => {
  const { titulo, autor, isbn, stock } = req.body;
  db.run("UPDATE libros SET titulo = ?, autor = ?, isbn = ?, stock = ? WHERE id = ?", [titulo, autor, isbn, stock, req.params.id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ updated: this.changes });
  });
});

app.delete('/api/libros/:id', (req, res) => {
  db.run("DELETE FROM libros WHERE id = ?", [req.params.id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ deleted: this.changes });
  });
});

app.patch('/api/libros/:id/stock', (req, res) => {
  const { cambio } = req.body;
  db.get("SELECT stock FROM libros WHERE id = ?", [req.params.id], (err, row) => {
    if (!row) return res.status(404).json({ error: 'Libro no encontrado' });
    if (row.stock + cambio < 0) return res.status(400).json({ error: 'Sin stock disponible' });
    
    db.run("UPDATE libros SET stock = stock + ? WHERE id = ?", [cambio, req.params.id], function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ nuevoStock: row.stock + cambio });
    });
  });
});

app.listen(3001, () => console.log('Microservicio Catalogo/Usuarios corriendo en http://localhost:3001'));
