# JujuyPoly 🦙🌋

Monopoly online multijugador por salas con temática de **Jujuy**, tablero ampliado de **44 casillas**, **Propiedades Especiales (Hitos)**, **Cartas Rotas pero Balanceadas**, **Eventos Globales**, **chistes internos editables** y **reglas de casa** configurables.

---

## Características Principales

- **Salas online por código (5 letras)** en tiempo real con **FastAPI + WebSockets** y frontend en **Next.js + Tailwind CSS**.
- **Tablero de 44 casillas (12×12)**:
  - 22 barrios/localidades jujeñas (Alto Comedero, Tilcara, Humahuaca, Purmamarca, Salinas Grandes, etc.).
  - 4 Estaciones (Terminal, Aeropuerto, Tren Solar de la Quebrada, Paso de Jama) y 2 Servicios (EJESA y Agua Potable).
  - **4 Hitos Jujeños**:
    - **Estadio 23 de Agosto "El Lobo"**: alquiler = suma de dados × $150 (×2 si sacó dobles) + pasiva de $150 cada vez que alguien saca dobles.
    - **Ingenio Ledesma** & **Ingenio La Esperanza**: dividendos de zafra (+$350) al pasar por Salida; si juntás ambos formás el **Consorcio Azucarero (×2)**.
    - **Feria de Perico**: alquiler progresivo según cuántas propiedades tenga el visitante.
- **Cartas Especiales Balanceadas (mano máx. 2, 1 por turno)**:
  - **Okupa**: al caer en propiedad ajena evitás pagar alquiler, el dueño te paga el 50% (tope $1.000) y bloqueás la casilla 2 turnos. Contrapeso: quedás atrincherado y el dueño puede desalojarte (dados 8+ o $300) mandándote a Comisaría 1ª.
  - **Amparo Judicial**: ventana de contraataque de 8 segundos para anular cartas ofensivas o esquivar un alquiler.
  - **Expropiación Express**, **Corte de Ruta RN9**, **Viento Norte**, **Temporada Alta en la Quebrada**, **Ofrenda a la Pachamama**.
- **Reglas de Casa configurables en el lobby**:
  - **Pozo Comunitario**: impuestos, fianzas y multas se acumulan en la **Peña (casilla 22)**.
  - **Subastas**: si declinás comprar una propiedad libre, toda la mesa puja en vivo.
  - **Modo Caos**: habilita supercartas (*Mega Okupa*, *Intervención Provincial*, *Alud en el Volcán*, *Dolarización Express*), eventos extra (*Bajada de los Diablos*, *Paro General*, *Lluvia de Empanadas*) y un Evento Global automático cada 3 rondas.

---

## Cómo editar los chistes internos

Abrí [`backend/app/data/chistes.json`](backend/app/data/chistes.json) y editá o agregá objetos con el formato:

```json
{
  "id": "chiste_13",
  "title": "Título del chiste",
  "text": "Texto que aparece en la bitácora.",
  "effect": "gain_cash",
  "amount": 400
}
```

Efectos soportados: `gain_cash`, `pay_pot`, `collect_from_all`, `pay_each_player`, `draw_special`, `move_to` (con `target_tile`).

---

## Correr en local

### 1. Backend (Python)

```powershell
python -m venv backend/.venv
backend\.venv\Scripts\pip.exe install -r backend/requirements.txt
$env:PYTHONPATH = "$PWD\backend"
backend\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

Tests:

```powershell
$env:PYTHONPATH = "$PWD\backend"
backend\.venv\Scripts\pytest.exe backend/tests -v
```

### 2. Frontend (Next.js)

```powershell
cd frontend
copy .env.example .env.local
npm install
npm run dev
```

Abrí `http://localhost:3000`.

---

## Despliegue (Vercel + Render / Railway)

### Backend en Render (o Railway / Fly.io)
1. Subí el repositorio a GitHub.
2. En **Render**, creá un **Web Service** usando este repo y configurá:
   - **Root Directory**: `backend`
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - **Environment Variable**: `ALLOWED_ORIGINS` = `https://tu-proyecto.vercel.app` (o `*` para pruebas).
   *(También incluimos [`backend/render.yaml`](backend/render.yaml) listo).*

### Frontend en Vercel
1. Importá el mismo repositorio en **Vercel**.
2. En **Root Directory** seleccioná `frontend`.
3. Agregá las variables de entorno:
   - `NEXT_PUBLIC_API_URL` = `https://tu-backend.onrender.com`
   - `NEXT_PUBLIC_WS_URL` = `wss://tu-backend.onrender.com`
4. Deploy y ¡a jugar!
