import os
import time
import psycopg2
from psycopg2.extras import RealDictCursor
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(title="MS Catalogo y Usuarios")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://admin:1234@db-catalogo:5432/catalogo_db")

def get_conn():
    for _ in range(15):
        try:
            return psycopg2.connect(DATABASE_URL, cursor_factory=RealDictCursor)
        except Exception:
            time.sleep(1)
    raise RuntimeError("No se pudo conectar a PostgreSQL catalogo_db")

@app.on_event("startup")
def init_db():
    conn = get_conn()
    cur = conn.cursor()
    cur.execute("""
        CREATE TABLE IF NOT EXISTS usuarios (
            id SERIAL PRIMARY KEY,
            nombre TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            rol TEXT NOT NULL
        );
    """)
    cur.execute("""
        CREATE TABLE IF NOT EXISTS libros (
            id SERIAL PRIMARY KEY,
            titulo TEXT NOT NULL,
            autor TEXT NOT NULL,
            isbn TEXT NOT NULL,
            stock INTEGER NOT NULL DEFAULT 0
        );
    """)
    cur.execute("""
        INSERT INTO usuarios (id, nombre, email, password, rol) VALUES
        (1, 'Ana Estudiante', 'estudiante@uni.edu', '1234', 'estudiante'),
        (2, 'Carlos Bibliotecario', 'admin@uni.edu', '1234', 'bibliotecario')
        ON CONFLICT (id) DO NOTHING;
    """)
    cur.execute("SELECT COUNT(*) AS total FROM libros;")
    if cur.fetchone()["total"] == 0:
        cur.execute("""
            INSERT INTO libros (titulo, autor, isbn, stock) VALUES
            ('Clean Code', 'Robert C. Martin', '978-0132350884', 3),
            ('Sistemas Distribuidos', 'Andrew S. Tanenbaum', '978-9702612803', 2),
            ('Base de Datos Relacionales', 'Abraham Silberschatz', '978-8448190330', 1);
        """)
    conn.commit()
    cur.close()
    conn.close()

class LoginReq(BaseModel):
    email: str
    password: str

class LibroIn(BaseModel):
    titulo: str
    autor: str
    isbn: str
    stock: int

class StockCambio(BaseModel):
    cambio: int

@app.post("/api/login")
def login(data: LoginReq):
    conn = get_conn()
    cur = conn.cursor()
    cur.execute(
        "SELECT id, nombre, email, rol FROM usuarios WHERE email = %s AND password = %s",
        (data.email, data.password)
    )
    user = cur.fetchone()
    cur.close()
    conn.close()
    if not user:
        raise HTTPException(status_code=401, detail="Credenciales invalidas")
    return user

@app.get("/api/libros")
def listar_libros(q: str = ""):
    conn = get_conn()
    cur = conn.cursor()
    patron = f"%{q}%"
    cur.execute(
        "SELECT * FROM libros WHERE titulo ILIKE %s OR autor ILIKE %s ORDER BY id ASC",
        (patron, patron)
    )
    libros = cur.fetchall()
    cur.close()
    conn.close()
    return libros

@app.post("/api/libros")
def crear_libro(libro: LibroIn):
    conn = get_conn()
    cur = conn.cursor()
    cur.execute(
        "INSERT INTO libros (titulo, autor, isbn, stock) VALUES (%s, %s, %s, %s) RETURNING *",
        (libro.titulo, libro.autor, libro.isbn, libro.stock)
    )
    creado = cur.fetchone()
    conn.commit()
    cur.close()
    conn.close()
    return creado

@app.put("/api/libros/{libro_id}")
def editar_libro(libro_id: int, libro: LibroIn):
    conn = get_conn()
    cur = conn.cursor()
    cur.execute(
        "UPDATE libros SET titulo=%s, autor=%s, isbn=%s, stock=%s WHERE id=%s RETURNING *",
        (libro.titulo, libro.autor, libro.isbn, libro.stock, libro_id)
    )
    actualizado = cur.fetchone()
    conn.commit()
    cur.close()
    conn.close()
    if not actualizado:
        raise HTTPException(status_code=404, detail="Libro no encontrado")
    return actualizado

@app.delete("/api/libros/{libro_id}")
def eliminar_libro(libro_id: int):
    conn = get_conn()
    cur = conn.cursor()
    cur.execute("DELETE FROM libros WHERE id=%s", (libro_id,))
    eliminados = cur.rowcount
    conn.commit()
    cur.close()
    conn.close()
    return {"deleted": eliminados}

@app.patch("/api/libros/{libro_id}/stock")
def actualizar_stock(libro_id: int, body: StockCambio):
    conn = get_conn()
    cur = conn.cursor()
    cur.execute("SELECT stock FROM libros WHERE id=%s", (libro_id,))
    row = cur.fetchone()
    if not row:
        cur.close()
        conn.close()
        raise HTTPException(status_code=404, detail="Libro no encontrado")
    nuevo_stock = row["stock"] + body.cambio
    if nuevo_stock < 0:
        cur.close()
        conn.close()
        raise HTTPException(status_code=400, detail="Sin stock disponible")
    cur.execute("UPDATE libros SET stock=%s WHERE id=%s", (nuevo_stock, libro_id))
    conn.commit()
    cur.close()
    conn.close()
    return {"nuevoStock": nuevo_stock}
