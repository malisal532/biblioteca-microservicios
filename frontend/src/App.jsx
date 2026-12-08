import React, { useEffect, useMemo, useState } from 'react';

const API = '/api';
const FORM_NUEVO = { titulo: '', autor: '', isbn: '', stock: 1 };

export default function App() {
  const [usuario, setUsuario] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorLogin, setErrorLogin] = useState('');
  const [cargandoLogin, setCargandoLogin] = useState(false);

  const [libros, setLibros] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [nuevoLibro, setNuevoLibro] = useState(FORM_NUEVO);
  const [creandoLibro, setCreandoLibro] = useState(false);

  const [libroEditando, setLibroEditando] = useState(null);
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);

  const [prestamos, setPrestamos] = useState([]);
  const [aviso, setAviso] = useState(null);

  const tema = {
    fondo: '#f6f5f2',
    nav: '#dce7f3',
    texto: '#2d3748',
    suave: '#5a6778',
    borde: '#e2e8f0',
    mentaBg: '#d8f3dc',
    mentaBd: '#95d5b2',
    mentaTx: '#1b4332',
    cieloBg: '#dbeafe',
    cieloBd: '#93c5fd',
    cieloTx: '#1e3a8a',
    mantBg: '#fef3c7',
    mantBd: '#fcd34d',
    mantTx: '#78350f',
    rosaBg: '#ffe4e6',
    rosaBd: '#fda4af',
    rosaTx: '#881337',
    lavBg: '#ede9fe',
    lavBd: '#c4b5fd',
    lavTx: '#4c1d95'
  };

  function mostrarAviso(tipo, texto) {
    setAviso({ tipo, texto });
  }

  async function leerJson(res) {
    try {
      return await res.json();
    } catch {
      return {};
    }
  }

  async function handleLogin(e) {
    e.preventDefault();
    setErrorLogin('');
    setCargandoLogin(true);
    try {
      const res = await fetch(`${API}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password: password.trim() })
      });
      const data = await leerJson(res);
      if (!res.ok) {
        setErrorLogin(data.detail || 'Credenciales invalidas');
        return;
      }
      setUsuario(data);
      setAviso(null);
    } catch {
      setErrorLogin('No se pudo conectar al API Gateway.');
    } finally {
      setCargandoLogin(false);
    }
  }

  async function cargarLibros(query = busqueda) {
    try {
      const res = await fetch(`${API}/libros?q=${encodeURIComponent(query.trim())}`);
      if (!res.ok) {
        mostrarAviso('danger', 'No se pudo cargar el catalogo de libros.');
        return;
      }
      const data = await leerJson(res);
      setLibros(Array.isArray(data) ? data : []);
    } catch {
      mostrarAviso('danger', 'Error de conexion al consultar el catalogo.');
    }
  }

  async function cargarPrestamos(user = usuario) {
    if (!user) return;
    const url = user.rol === 'estudiante' ? `${API}/prestamos?usuario_id=${user.id}` : `${API}/prestamos`;
    try {
      const res = await fetch(url);
      if (!res.ok) {
        mostrarAviso('danger', 'No se pudieron cargar los prestamos.');
        return;
      }
      const data = await leerJson(res);
      setPrestamos(Array.isArray(data) ? data : []);
    } catch {
      mostrarAviso('danger', 'Error de conexion al consultar los prestamos.');
    }
  }

  useEffect(() => {
    if (usuario) {
      cargarLibros('');
      cargarPrestamos(usuario);
    }
  }, [usuario]);

  async function crearLibro(e) {
    e.preventDefault();
    const stockNum = Number(nuevoLibro.stock);
    if (!Number.isFinite(stockNum) || stockNum < 0) {
      mostrarAviso('danger', 'El stock debe ser un numero mayor o igual a 0.');
      return;
    }

    const payload = {
      titulo: nuevoLibro.titulo.trim(),
      autor: nuevoLibro.autor.trim(),
      isbn: nuevoLibro.isbn.trim(),
      stock: Math.floor(stockNum)
    };

    setCreandoLibro(true);
    try {
      const res = await fetch(`${API}/libros`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await leerJson(res);
      if (!res.ok) {
        mostrarAviso('danger', data.detail || 'No se pudo registrar el libro.');
        return;
      }
      setNuevoLibro(FORM_NUEVO);
      await cargarLibros();
      mostrarAviso('success', `Libro "${data.titulo || payload.titulo}" agregado al catalogo.`);
    } catch {
      mostrarAviso('danger', 'Error de conexion al registrar el libro.');
    } finally {
      setCreandoLibro(false);
    }
  }

  function abrirModalEditar(libro) {
    setLibroEditando({
      id: libro.id,
      titulo: libro.titulo ?? '',
      autor: libro.autor ?? '',
      isbn: libro.isbn ?? '',
      stock: Number(libro.stock ?? 0)
    });
  }

  function cerrarModalEditar() {
    if (!guardandoEdicion) {
      setLibroEditando(null);
    }
  }

  async function guardarEdicionLibro(e) {
    e.preventDefault();
    if (!libroEditando || !libroEditando.id) return;

    const stockNum = Number(libroEditando.stock);
    if (!Number.isFinite(stockNum) || stockNum < 0) {
      mostrarAviso('danger', 'El stock debe ser un numero mayor o igual a 0.');
      return;
    }

    const payload = {
      titulo: libroEditando.titulo.trim(),
      autor: libroEditando.autor.trim(),
      isbn: libroEditando.isbn.trim(),
      stock: Math.floor(stockNum)
    };

    setGuardandoEdicion(true);
    try {
      const res = await fetch(`${API}/libros/${libroEditando.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await leerJson(res);
      if (!res.ok) {
        mostrarAviso('danger', data.detail || 'No se pudieron guardar los cambios.');
        return;
      }
      setLibroEditando(null);
      await cargarLibros();
      mostrarAviso('success', `Libro #${payload.id} ("${data.titulo || payload.titulo}") actualizado.`);
    } catch {
      mostrarAviso('danger', 'Error de conexion al actualizar el libro.');
    } finally {
      setGuardandoEdicion(false);
    }
  }

  async function eliminarLibro(libro) {
    const okConfirm = window.confirm(`Deseas eliminar "${libro.titulo}"?`);
    if (!okConfirm) return;

    try {
      const res = await fetch(`${API}/libros/${libro.id}`, { method: 'DELETE' });
      const data = await leerJson(res);
      if (!res.ok) {
        mostrarAviso('danger', data.detail || 'No se pudo eliminar el libro.');
        return;
      }
      if (libroEditando?.id === libro.id) {
        setLibroEditando(null);
      }
      await cargarLibros();
      mostrarAviso('success', `Libro "${libro.titulo}" eliminado.`);
    } catch {
      mostrarAviso('danger', 'Error de conexion al eliminar el libro.');
    }
  }

  async function solicitarPrestamo(libro) {
    try {
      const res = await fetch(`${API}/prestamos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          usuario_id: usuario.id,
          usuario_nombre: usuario.nombre,
          libro_id: libro.id,
          libro_titulo: libro.titulo
        })
      });
      const data = await leerJson(res);
      if (!res.ok) {
        mostrarAviso('danger', data.detail || 'No se pudo solicitar el prestamo.');
        return;
      }
      await cargarPrestamos();
      mostrarAviso('success', `Prestamo solicitado para "${libro.titulo}".`);
    } catch {
      mostrarAviso('danger', 'Error de conexion al solicitar el prestamo.');
    }
  }

  async function cambiarEstado(id, estado) {
    try {
      const res = await fetch(`${API}/prestamos/${id}/estado`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estado })
      });
      const data = await leerJson(res);
      if (!res.ok) {
        mostrarAviso('danger', data.detail || 'No se pudo actualizar el estado.');
        return;
      }
      await Promise.all([cargarLibros(), cargarPrestamos()]);
      mostrarAviso('success', `Prestamo #${id} actualizado a "${estado}".`);
    } catch {
      mostrarAviso('danger', 'Error de conexion al actualizar el estado.');
    }
  }

  const resumen = useMemo(() => {
    const ejemplares = libros.reduce((acc, l) => acc + (Number(l.stock) || 0), 0);
    const activos = prestamos.filter(p => p.estado === 'pendiente' || p.estado === 'aprobado').length;
    return { titulos: libros.length, ejemplares, activos };
  }, [libros, prestamos]);

  function estiloEstadoPrestamo(estado) {
    switch (estado) {
      case 'aprobado':
        return { backgroundColor: tema.mentaBg, color: tema.mentaTx, border: `1px solid ${tema.mentaBd}` };
      case 'pendiente':
        return { backgroundColor: tema.mantBg, color: tema.mantTx, border: `1px solid ${tema.mantBd}` };
      case 'devuelto':
        return { backgroundColor: tema.cieloBg, color: tema.cieloTx, border: `1px solid ${tema.cieloBd}` };
      case 'rechazado':
        return { backgroundColor: tema.rosaBg, color: tema.rosaTx, border: `1px solid ${tema.rosaBd}` };
      default:
        return { backgroundColor: tema.lavBg, color: tema.lavTx, border: `1px solid ${tema.lavBd}` };
    }
  }

  if (!usuario) {
    return (
      <div
        className="min-vh-100 d-flex align-items-center py-5"
        style={{ background: 'linear-gradient(135deg, #e8eef5 0%, #f3e8ff 50%, #dcfce7 100%)', color: tema.texto }}
      >
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-md-5">
              <div className="card border-0 shadow-sm rounded-4">
                <div className="p-4 text-center rounded-top-4" style={{ backgroundColor: tema.nav, color: tema.texto }}>
                  <span className="badge rounded-pill mb-2 px-3 py-1" style={{ backgroundColor: tema.lavBg, color: tema.lavTx }}>
                    Sistema Universitario
                  </span>
                  <h4 className="mb-1 fw-bold">Biblioteca Universitaria</h4>
                  <p className="mb-0 small" style={{ color: tema.suave }}>Acceso al catalogo y prestamos</p>
                </div>
                <div className="card-body p-4 bg-white rounded-bottom-4">
                  <form onSubmit={handleLogin}>
                    <div className="mb-3">
                      <label className="form-label small fw-semibold">Correo electronico</label>
                      <input
                        type="email"
                        className="form-control"
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        placeholder="estudiante@uni.edu o admin@uni.edu"
                        required
                      />
                    </div>
                    <div className="mb-3">
                      <label className="form-label small fw-semibold">Contrasena</label>
                      <input
                        type="password"
                        className="form-control"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        placeholder="1234"
                        required
                      />
                    </div>
                    <button
                      type="submit"
                      className="btn w-100 py-2 fw-semibold"
                      style={{ backgroundColor: tema.cieloBg, color: tema.cieloTx, border: `1px solid ${tema.cieloBd}` }}
                      disabled={cargandoLogin}
                    >
                      {cargandoLogin ? 'Ingresando...' : 'Iniciar sesion'}
                    </button>
                  </form>
                  {errorLogin && (
                    <div className="mt-3 p-2 px-3 rounded-3 small" style={{ backgroundColor: tema.rosaBg, color: tema.rosaTx, border: `1px solid ${tema.rosaBd}` }}>
                      {errorLogin}
                    </div>
                  )}
                  <hr className="my-3" />
                  <div className="small" style={{ color: tema.suave }}>
                    <div><strong>Estudiante:</strong> estudiante@uni.edu / 1234</div>
                    <div><strong>Bibliotecario:</strong> admin@uni.edu / 1234</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const esBiblio = usuario.rol === 'bibliotecario';

  return (
    <div className="min-vh-100" style={{ backgroundColor: tema.fondo, color: tema.texto }}>
      <nav className="navbar px-4 py-3 border-bottom" style={{ backgroundColor: tema.nav, borderColor: tema.borde }}>
        <span className="navbar-brand fw-bold mb-0" style={{ color: tema.texto }}>
          Biblioteca Universitaria
        </span>
        <div className="d-flex align-items-center gap-3">
          <div className="text-end lh-sm">
            <div className="fw-semibold small">{usuario.nombre}</div>
            <span
              className="badge rounded-pill text-capitalize"
              style={{
                backgroundColor: esBiblio ? tema.lavBg : tema.mentaBg,
                color: esBiblio ? tema.lavTx : tema.mentaTx
              }}
            >
              {usuario.rol}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-sm bg-white fw-semibold"
            style={{ color: tema.texto, border: `1px solid ${tema.cieloBd}` }}
            onClick={() => {
              setUsuario(null);
              setNuevoLibro(FORM_NUEVO);
              setLibroEditando(null);
              setAviso(null);
            }}
          >
            Salir
          </button>
        </div>
      </nav>

      <div className="container py-4">
        <div className="row g-3 mb-4">
          <div className="col-md-4">
            <div className="card border-0 shadow-sm rounded-3" style={{ backgroundColor: tema.cieloBg, color: tema.cieloTx }}>
              <div className="card-body py-3">
                <div className="small fw-semibold opacity-75">Titulos registrados</div>
                <div className="fs-3 fw-bold">{resumen.titulos}</div>
              </div>
            </div>
          </div>
          <div className="col-md-4">
            <div className="card border-0 shadow-sm rounded-3" style={{ backgroundColor: tema.mentaBg, color: tema.mentaTx }}>
              <div className="card-body py-3">
                <div className="small fw-semibold opacity-75">Ejemplares disponibles</div>
                <div className="fs-3 fw-bold">{resumen.ejemplares}</div>
              </div>
            </div>
          </div>
          <div className="col-md-4">
            <div className="card border-0 shadow-sm rounded-3" style={{ backgroundColor: tema.mantBg, color: tema.mantTx }}>
              <div className="card-body py-3">
                <div className="small fw-semibold opacity-75">
                  {esBiblio ? 'Prestamos activos / pendientes' : 'Mis prestamos activos'}
                </div>
                <div className="fs-3 fw-bold">{resumen.activos}</div>
              </div>
            </div>
          </div>
        </div>

        {aviso && (
          <div
            className="d-flex justify-content-between align-items-center p-3 mb-4 rounded-3 shadow-sm"
            style={
              aviso.tipo === 'danger'
                ? { backgroundColor: tema.rosaBg, color: tema.rosaTx, border: `1px solid ${tema.rosaBd}` }
                : { backgroundColor: tema.mentaBg, color: tema.mentaTx, border: `1px solid ${tema.mentaBd}` }
            }
          >
            <span className="small fw-semibold">{aviso.texto}</span>
            <button
              type="button"
              className="btn btn-sm bg-white py-0 px-2"
              style={{ color: tema.texto, border: `1px solid ${tema.borde}` }}
              onClick={() => setAviso(null)}
            >
              x
            </button>
          </div>
        )}

        {esBiblio && (
          <div className="card border-0 shadow-sm rounded-3 mb-4 bg-white" style={{ borderTop: `4px solid ${tema.mentaBd}` }}>
            <div className="card-body p-4">
              <h5 className="mb-3 fw-bold">Registrar nuevo libro</h5>
              <form className="row g-3" onSubmit={crearLibro}>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold">Titulo</label>
                  <input
                    className="form-control"
                    placeholder="Titulo del libro"
                    value={nuevoLibro.titulo}
                    onChange={e => setNuevoLibro({ ...nuevoLibro, titulo: e.target.value })}
                    required
                  />
                </div>
                <div className="col-md-3">
                  <label className="form-label small fw-semibold">Autor</label>
                  <input
                    className="form-control"
                    placeholder="Nombre del autor"
                    value={nuevoLibro.autor}
                    onChange={e => setNuevoLibro({ ...nuevoLibro, autor: e.target.value })}
                    required
                  />
                </div>
                <div className="col-md-3">
                  <label className="form-label small fw-semibold">ISBN</label>
                  <input
                    className="form-control"
                    placeholder="978-..."
                    value={nuevoLibro.isbn}
                    onChange={e => setNuevoLibro({ ...nuevoLibro, isbn: e.target.value })}
                    required
                  />
                </div>
                <div className="col-md-2">
                  <label className="form-label small fw-semibold">Stock</label>
                  <input
                    type="number"
                    min="0"
                    className="form-control"
                    value={nuevoLibro.stock}
                    onChange={e => setNuevoLibro({ ...nuevoLibro, stock: e.target.value })}
                    required
                  />
                </div>
                <div className="col-12">
                  <button
                    type="submit"
                    className="btn fw-semibold px-4"
                    style={{ backgroundColor: tema.mentaBg, color: tema.mentaTx, border: `1px solid ${tema.mentaBd}` }}
                    disabled={creandoLibro}
                  >
                    {creandoLibro ? 'Guardando...' : 'Agregar libro'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <div className="card border-0 shadow-sm rounded-3 mb-4 bg-white">
          <div className="card-body p-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <h5 className="mb-0 fw-bold">Catalogo de libros</h5>
              <div className="d-flex gap-2" style={{ minWidth: '260px' }}>
                <input
                  className="form-control form-control-sm"
                  placeholder="Buscar por titulo o autor..."
                  value={busqueda}
                  onChange={e => {
                    const texto = e.target.value;
                    setBusqueda(texto);
                    cargarLibros(texto);
                  }}
                />
                {busqueda && (
                  <button
                    type="button"
                    className="btn btn-sm bg-white"
                    style={{ border: `1px solid ${tema.borde}`, color: tema.texto }}
                    onClick={() => {
                      setBusqueda('');
                      cargarLibros('');
                    }}
                  >
                    Limpiar
                  </button>
                )}
              </div>
            </div>

            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead>
                  <tr style={{ backgroundColor: tema.nav, color: tema.texto }}>
                    <th style={{ backgroundColor: tema.nav }}>ID</th>
                    <th style={{ backgroundColor: tema.nav }}>Titulo</th>
                    <th style={{ backgroundColor: tema.nav }}>Autor</th>
                    <th style={{ backgroundColor: tema.nav }}>ISBN</th>
                    <th style={{ backgroundColor: tema.nav }}>Stock</th>
                    <th style={{ backgroundColor: tema.nav }}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {libros.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="text-center py-4" style={{ color: tema.suave }}>
                        No hay libros para mostrar.
                      </td>
                    </tr>
                  ) : (
                    libros.map(l => (
                      <tr key={l.id}>
                        <td className="fw-semibold">#{l.id}</td>
                        <td className="fw-semibold">{l.titulo}</td>
                        <td>{l.autor}</td>
                        <td><code>{l.isbn}</code></td>
                        <td>
                          <span
                            className="badge rounded-pill px-3 py-1"
                            style={
                              l.stock > 0
                                ? { backgroundColor: tema.mentaBg, color: tema.mentaTx, border: `1px solid ${tema.mentaBd}` }
                                : { backgroundColor: tema.rosaBg, color: tema.rosaTx, border: `1px solid ${tema.rosaBd}` }
                            }
                          >
                            {l.stock > 0 ? `${l.stock} disponibles` : 'Agotado'}
                          </span>
                        </td>
                        <td>
                          {esBiblio ? (
                            <div className="d-flex gap-2">
                              <button
                                type="button"
                                className="btn btn-sm fw-semibold"
                                style={{ backgroundColor: tema.mantBg, color: tema.mantTx, border: `1px solid ${tema.mantBd}` }}
                                onClick={() => abrirModalEditar(l)}
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm fw-semibold"
                                style={{ backgroundColor: tema.rosaBg, color: tema.rosaTx, border: `1px solid ${tema.rosaBd}` }}
                                onClick={() => eliminarLibro(l)}
                              >
                                Eliminar
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-sm fw-semibold"
                              style={{ backgroundColor: tema.cieloBg, color: tema.cieloTx, border: `1px solid ${tema.cieloBd}` }}
                              disabled={l.stock <= 0}
                              onClick={() => solicitarPrestamo(l)}
                            >
                              Solicitar prestamo
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="card border-0 shadow-sm rounded-3 bg-white">
          <div className="card-body p-4">
            <h5 className="mb-3 fw-bold">
              {esBiblio ? 'Gestion de prestamos' : 'Mi historial de prestamos'}
            </h5>
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead>
                  <tr style={{ backgroundColor: tema.lavBg, color: tema.lavTx }}>
                    <th style={{ backgroundColor: tema.lavBg }}>ID</th>
                    <th style={{ backgroundColor: tema.lavBg }}>Usuario</th>
                    <th style={{ backgroundColor: tema.lavBg }}>Libro</th>
                    <th style={{ backgroundColor: tema.lavBg }}>Fecha</th>
                    <th style={{ backgroundColor: tema.lavBg }}>Estado</th>
                    <th style={{ backgroundColor: tema.lavBg }}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {prestamos.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="text-center py-4" style={{ color: tema.suave }}>
                        No hay prestamos registrados.
                      </td>
                    </tr>
                  ) : (
                    prestamos.map(p => (
                      <tr key={p.id}>
                        <td className="fw-semibold">#{p.id}</td>
                        <td>{p.usuario_nombre}</td>
                        <td>{p.libro_titulo}</td>
                        <td>{p.fecha_solicitud}</td>
                        <td>
                          <span className="badge rounded-pill px-3 py-1" style={estiloEstadoPrestamo(p.estado)}>
                            {p.estado}
                          </span>
                        </td>
                        <td>
                          {esBiblio && p.estado === 'pendiente' && (
                            <div className="d-flex gap-2">
                              <button
                                type="button"
                                className="btn btn-sm fw-semibold"
                                style={{ backgroundColor: tema.mentaBg, color: tema.mentaTx, border: `1px solid ${tema.mentaBd}` }}
                                onClick={() => cambiarEstado(p.id, 'aprobado')}
                              >
                                Aprobar
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm fw-semibold"
                                style={{ backgroundColor: tema.rosaBg, color: tema.rosaTx, border: `1px solid ${tema.rosaBd}` }}
                                onClick={() => cambiarEstado(p.id, 'rechazado')}
                              >
                                Rechazar
                              </button>
                            </div>
                          )}
                          {esBiblio && p.estado === 'aprobado' && (
                            <button
                              type="button"
                              className="btn btn-sm fw-semibold"
                              style={{ backgroundColor: tema.cieloBg, color: tema.cieloTx, border: `1px solid ${tema.cieloBd}` }}
                              onClick={() => cambiarEstado(p.id, 'devuelto')}
                            >
                              Registrar devolucion
                            </button>
                          )}
                          {(!esBiblio || (p.estado !== 'pendiente' && p.estado !== 'aprobado')) && (
                            <span style={{ color: tema.suave }}>-</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {libroEditando && (
        <div
          className="modal d-block"
          tabIndex="-1"
          role="dialog"
          style={{ backgroundColor: 'rgba(45, 55, 72, 0.35)' }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow rounded-4 overflow-hidden">
              <div className="modal-header border-0" style={{ backgroundColor: tema.mantBg, color: tema.mantTx }}>
                <h5 className="modal-title fw-bold mb-0">Editar libro #{libroEditando.id}</h5>
                <button
                  type="button"
                  className="btn btn-sm bg-white"
                  style={{ color: tema.texto }}
                  onClick={cerrarModalEditar}
                  disabled={guardandoEdicion}
                >
                  x
                </button>
              </div>
              <form onSubmit={guardarEdicionLibro}>
                <div className="modal-body p-4 bg-white">
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Titulo</label>
                    <input
                      className="form-control"
                      value={libroEditando.titulo}
                      onChange={e => setLibroEditando({ ...libroEditando, titulo: e.target.value })}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Autor</label>
                    <input
                      className="form-control"
                      value={libroEditando.autor}
                      onChange={e => setLibroEditando({ ...libroEditando, autor: e.target.value })}
                      required
                    />
                  </div>
                  <div className="row g-3">
                    <div className="col-sm-7">
                      <label className="form-label small fw-semibold">ISBN</label>
                      <input
                        className="form-control"
                        value={libroEditando.isbn}
                        onChange={e => setLibroEditando({ ...libroEditando, isbn: e.target.value })}
                        required
                      />
                    </div>
                    <div className="col-sm-5">
                      <label className="form-label small fw-semibold">Stock</label>
                      <input
                        type="number"
                        min="0"
                        className="form-control"
                        value={libroEditando.stock}
                        onChange={e => setLibroEditando({ ...libroEditando, stock: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                </div>
                <div className="modal-footer bg-white border-top-0 px-4 pb-4">
                  <button
                    type="button"
                    className="btn fw-semibold"
                    style={{ backgroundColor: tema.fondo, color: tema.texto, border: `1px solid ${tema.borde}` }}
                    onClick={cerrarModalEditar}
                    disabled={guardandoEdicion}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="btn fw-semibold px-4"
                    style={{ backgroundColor: tema.mentaBg, color: tema.mentaTx, border: `1px solid ${tema.mentaBd}` }}
                    disabled={guardandoEdicion}
                  >
                    {guardandoEdicion ? 'Guardando...' : 'Guardar cambios'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}