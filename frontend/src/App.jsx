import React, { useEffect, useState } from 'react';

const API = '/api';

export default function App() {
  const [usuario, setUsuario] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorLogin, setErrorLogin] = useState('');

  const [libros, setLibros] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [formLibro, setFormLibro] = useState({ id: null, titulo: '', autor: '', isbn: '', stock: 1 });

  const [prestamos, setPrestamos] = useState([]);

  async function handleLogin(e) {
    e.preventDefault();
    setErrorLogin('');
    try {
      const res = await fetch(`${API}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password: password.trim() })
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorLogin(data.detail || 'Credenciales inválidas');
        return;
      }
      setUsuario(data);
    } catch {
      setErrorLogin('No se pudo conectar al API Gateway.');
    }
  }

  async function cargarLibros(query = busqueda) {
    const res = await fetch(`${API}/libros?q=${encodeURIComponent(query)}`);
    if (res.ok) setLibros(await res.json());
  }

  async function cargarPrestamos(user = usuario) {
    if (!user) return;
    const url = user.rol === 'estudiante' ? `${API}/prestamos?usuario_id=${user.id}` : `${API}/prestamos`;
    const res = await fetch(url);
    if (res.ok) setPrestamos(await res.json());
  }

  useEffect(() => {
    if (usuario) {
      cargarLibros();
      cargarPrestamos(usuario);
    }
  }, [usuario]);

  async function guardarLibro(e) {
    e.preventDefault();
    const payload = {
      titulo: formLibro.titulo.trim(),
      autor: formLibro.autor.trim(),
      isbn: formLibro.isbn.trim(),
      stock: Number(formLibro.stock)
    };
    const url = formLibro.id ? `${API}/libros/${formLibro.id}` : `${API}/libros`;
    const method = formLibro.id ? 'PUT' : 'POST';
    await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    setFormLibro({ id: null, titulo: '', autor: '', isbn: '', stock: 1 });
    cargarLibros();
  }

  async function eliminarLibro(id) {
    await fetch(`${API}/libros/${id}`, { method: 'DELETE' });
    cargarLibros();
  }

  async function solicitarPrestamo(libro) {
    await fetch(`${API}/prestamos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        usuario_id: usuario.id,
        usuario_nombre: usuario.nombre,
        libro_id: libro.id,
        libro_titulo: libro.titulo
      })
    });
    cargarPrestamos();
  }

  async function cambiarEstado(id, estado) {
    const res = await fetch(`${API}/prestamos/${id}/estado`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ estado })
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.detail || 'Error al actualizar estado');
      return;
    }
    cargarLibros();
    cargarPrestamos();
  }

  if (!usuario) {
    return (
      <div className="container py-5">
        <div className="row justify-content-center">
          <div className="col-md-5">
            <div className="card shadow-sm">
              <div className="card-body">
                <h4 className="mb-3 text-center">Biblioteca Universitaria</h4>
                <form onSubmit={handleLogin}>
                  <div className="mb-3">
                    <label className="form-label">Correo</label>
                    <input className="form-control" value={email} onChange={e => setEmail(e.target.value)} placeholder="estudiante@uni.edu o admin@uni.edu" />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Contraseña</label>
                    <input type="password" className="form-control" value={password} onChange={e => setPassword(e.target.value)} placeholder="1234" />
                  </div>
                  <button className="btn btn-primary w-100">Iniciar Sesión</button>
                </form>
                {errorLogin && <div className="text-danger small mt-2">{errorLogin}</div>}
                <hr />
                <small className="text-muted">
                  Estudiante: estudiante@uni.edu / 1234<br />
                  Bibliotecario: admin@uni.edu / 1234
                </small>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const esBiblio = usuario.rol === 'bibliotecario';

  return (
    <>
      <nav className="navbar navbar-dark bg-dark px-4">
        <span className="navbar-brand">Biblioteca Universitaria</span>
        <div className="text-white">
          <span className="me-3">{usuario.nombre} ({usuario.rol})</span>
          <button className="btn btn-sm btn-outline-light" onClick={() => setUsuario(null)}>Salir</button>
        </div>
      </nav>

      <div className="container py-4">
        {esBiblio && (
          <div className="card shadow-sm mb-4">
            <div className="card-body">
              <h5>{formLibro.id ? `Editar Libro #${formLibro.id}` : 'Registrar Libro'}</h5>
              <form className="row g-2" onSubmit={guardarLibro}>
                <div className="col-md-4"><input className="form-control" placeholder="Título" value={formLibro.titulo} onChange={e => setFormLibro({ ...formLibro, titulo: e.target.value })} required /></div>
                <div className="col-md-3"><input className="form-control" placeholder="Autor" value={formLibro.autor} onChange={e => setFormLibro({ ...formLibro, autor: e.target.value })} required /></div>
                <div className="col-md-3"><input className="form-control" placeholder="ISBN" value={formLibro.isbn} onChange={e => setFormLibro({ ...formLibro, isbn: e.target.value })} required /></div>
                <div className="col-md-2"><input type="number" min="0" className="form-control" placeholder="Stock" value={formLibro.stock} onChange={e => setFormLibro({ ...formLibro, stock: e.target.value })} required /></div>
                <div className="col-12 mt-2">
                  <button className="btn btn-success btn-sm me-2">Guardar</button>
                  {formLibro.id && <button type="button" className="btn btn-secondary btn-sm" onClick={() => setFormLibro({ id: null, titulo: '', autor: '', isbn: '', stock: 1 })}>Cancelar</button>}
                </div>
              </form>
            </div>
          </div>
        )}

        <div className="card shadow-sm mb-4">
          <div className="card-body">
            <div className="d-flex justify-content-between mb-3">
              <h5 className="mb-0">Catálogo de Libros</h5>
              <input className="form-control w-25" placeholder="Buscar..." value={busqueda} onChange={e => { setBusqueda(e.target.value); cargarLibros(e.target.value); }} />
            </div>
            <table className="table table-bordered align-middle">
              <thead className="table-dark">
                <tr><th>ID</th><th>Título</th><th>Autor</th><th>ISBN</th><th>Stock</th><th>Acciones</th></tr>
              </thead>
              <tbody>
                {libros.map(l => (
                  <tr key={l.id}>
                    <td>{l.id}</td>
                    <td>{l.titulo}</td>
                    <td>{l.autor}</td>
                    <td>{l.isbn}</td>
                    <td><span className={`badge ${l.stock > 0 ? 'bg-success' : 'bg-danger'}`}>{l.stock}</span></td>
                    <td>
                      {esBiblio ? (
                        <>
                          <button className="btn btn-warning btn-sm me-1" onClick={() => setFormLibro(l)}>Editar</button>
                          <button className="btn btn-danger btn-sm" onClick={() => eliminarLibro(l.id)}>Eliminar</button>
                        </>
                      ) : (
                        <button className="btn btn-primary btn-sm" disabled={l.stock <= 0} onClick={() => solicitarPrestamo(l)}>Solicitar préstamo</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card shadow-sm">
          <div className="card-body">
            <h5>{esBiblio ? 'Gestión de Préstamos' : 'Mi Historial'}</h5>
            <table className="table table-bordered align-middle">
              <thead className="table-secondary">
                <tr><th>ID</th><th>Usuario</th><th>Libro</th><th>Fecha</th><th>Estado</th><th>Acciones</th></tr>
              </thead>
              <tbody>
                {prestamos.map(p => (
                  <tr key={p.id}>
                    <td>{p.id}</td>
                    <td>{p.usuario_nombre}</td>
                    <td>{p.libro_titulo}</td>
                    <td>{p.fecha_solicitud}</td>
                    <td><span className="badge bg-info text-dark">{p.estado}</span></td>
                    <td>
                      {esBiblio && p.estado === 'pendiente' && (
                        <>
                          <button className="btn btn-success btn-sm me-1" onClick={() => cambiarEstado(p.id, 'aprobado')}>Aprobar</button>
                          <button className="btn btn-danger btn-sm" onClick={() => cambiarEstado(p.id, 'rechazado')}>Rechazar</button>
                        </>
                      )}
                      {esBiblio && p.estado === 'aprobado' && (
                        <button className="btn btn-primary btn-sm" onClick={() => cambiarEstado(p.id, 'devuelto')}>Registrar devolución</button>
                      )}
                      {(!esBiblio || (p.estado !== 'pendiente' && p.estado !== 'aprobado')) && '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
