import os
import time
from datetime import datetime
import httpx
import psycopg2
from psycopg2.extras import RealDictCursor
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(title="MS Prestamos")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://admin:1234@db-prestamos:5432/prestamos_db")
CATALOGO_URL = os.getenv("CATALOGO_URL", "http://ms-catalogo:8001/api/libros")

def get_conn():
    for _ in range(15):
        try:
            return psycopg2.connect(DATABASE_URL, cursor_factory=RealDictCursor)
        except Exception:
            time.sleep(1)
    raise RuntimeError("No se pudo conectar a PostgreSQL prestamos_db")

@app.on_event("startup")
def init_db():
    conn = get_conn()
    cur = conn.cursor()
    cur.execute("""
        CREATE TABLE IF NOT EXISTS prestamos (
            id SERIAL PRIMARY KEY,
            usuario_id INTEGER NOT NULL,
            usuario_nombre TEXT NOT NULL,
            libro_id INTEGER NOT NULL,
            libro_titulo TEXT NOT NULL,
            estado TEXT NOT NULL DEFAULT 'pendiente',
            fecha_solicitud TEXT NOT NULL
        );
    """)
    conn.commit()
    cur.close()
    conn.close()

class PrestamoIn(BaseModel):
    usuario_id: int
    usuario_nombre: str
    libro_id: int
    libro_titulo: str

class EstadoIn(BaseModel):
    estado: str

@app.post("/api/prestamos")
def solicitar_prestamo(data: PrestamoIn):
    fecha = datetime.now().strftime("%d/%m/%Y")
    conn = get_conn()
    cur = conn.cursor()
    cur.execute(
        """INSERT INTO prestamos (usuario_id, usuario_nombre, libro_id, libro_titulo, estado, fecha_solicitud)
           VALUES (%s, %s, %s, %s, 'pendiente', %s) RETURNING *""",
        (data.usuario_id, data.usuario_nombre, data.libro_id, data.libro_titulo, fecha)
    )
    creado = cur.fetchone()
    conn.commit()
    cur.close()
    conn.close()
    return creado

@app.get("/api/prestamos")
def listar_prestamos(usuario_id: int | None = None):
    conn = get_conn()
    cur = conn.cursor()
    if usuario_id is not None:
        cur.execute("SELECT * FROM prestamos WHERE usuario_id = %s ORDER BY id DESC", (usuario_id,))
    else:
        cur.execute("SELECT * FROM prestamos ORDER BY id DESC")
    rows = cur.fetchall()
    cur.close()
    conn.close()
    return rows

@app.patch("/api/prestamos/{prestamo_id}/estado")
def cambiar_estado(prestamo_id: int, body: EstadoIn):
    conn = get_conn()
    cur = conn.cursor()
    cur.execute("SELECT * FROM prestamos WHERE id = %s", (prestamo_id,))
    prestamo = cur.fetchone()
    if not prestamo:
        cur.close()
        conn.close()
        raise HTTPException(status_code=404, detail="Prestamo no encontrado")

    try:
        if body.estado == "aprobado" and prestamo["estado"] == "pendiente":
            r = httpx.patch(f"{CATALOGO_URL}/{prestamo['libro_id']}/stock", json={"cambio": -1}, timeout=5.0)
            if r.status_code != 200:
                cur.close()
                conn.close()
                raise HTTPException(status_code=400, detail=r.json().get("detail", "No se pudo descontar stock"))
        elif body.estado == "devuelto" and prestamo["estado"] == "aprobado":
            r = httpx.patch(f"{CATALOGO_URL}/{prestamo['libro_id']}/stock", json={"cambio": 1}, timeout=5.0)
            if r.status_code != 200:
                cur.close()
                conn.close()
                raise HTTPException(status_code=400, detail="No se pudo restaurar stock")
    except httpx.RequestError:
        cur.close()
        conn.close()
        raise HTTPException(status_code=500, detail="Error de comunicacion con ms-catalogo")

    cur.execute("UPDATE prestamos SET estado = %s WHERE id = %s RETURNING *", (body.estado, prestamo_id))
    actualizado = cur.fetchone()
    conn.commit()
    cur.close()
    conn.close()
    return actualizado
