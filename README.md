# 📅 Working Days API (Next.js)

API REST con **Next.js + TypeScript** (API Routes) que calcula **fechas hábiles en Colombia**, teniendo en cuenta fines de semana, festivos nacionales y jornada laboral **(08:00–12:00 y 13:00–17:00)**. El cálculo se hace en **America/Bogota** y la respuesta siempre es **UTC ISO 8601 (Z)**.

---

## 🚀 Instalación y uso (Next.js)

```bash
# Clonar el repo (versión Next.js)
git clone https://github.com/<tu-usuario>/workingdays-next.git
cd workingdays-next

# Dependencias
npm install

# Desarrollo
npm run dev   # http://localhost:3000
```

**Endpoint local:** `http://localhost:3000/api/working-date`

**Ejemplo de uso:**
```bash
curl "http://localhost:3000/api/working-date?days=1&hours=3&date=2025-08-05T20:00:00Z"
```
**Respuesta esperada:**
```json
{ "date": "2025-08-07T15:00:00Z" }
```

---

## ✅ Casos clave (contrato validado)

- Viernes 5:00 p.m. + 1h → Lunes 9:00 a.m. COL → `2025-08-04T14:00:00Z`  
- Domingo 6:00 p.m. + 1d → Lunes 5:00 p.m. COL → `2025-08-04T22:00:00Z`  
- Martes 3:00 p.m. + 1d + 3h → Jueves 10:00 a.m. COL → `2025-08-07T15:00:00Z`  
- 2025-04-10T15:00:00Z + 5d + 4h (Semana Santa) → `2025-04-21T20:00:00Z`

---

## 🏗️ Estructura del proyecto (Next.js App Router)

```
src/
├─ app/
│  └─ api/
│     └─ working-date/
│        └─ route.ts          # Endpoint REST (GET)
├─ lib/
│  ├─ businessTime.ts         # Lógica de negocio (días/horas hábiles)
│  └─ holidays.ts             # Festivos (fetch + caché)
├─ pages/                      # (vacío o tu app; no requerido para la API)
├─ styles/ ...                 # (opcional)
├─ next.config.js
├─ tsconfig.json               # paths: { "@/*": ["./src/*"] }
└─ package.json
```

> Si NO creaste el proyecto con `--src-dir`, coloca la ruta en `app/api/working-date/route.ts` y los helpers en `lib/`.

---

### CI/CD con GitHub Actions
> Futuro: se puede conectar a Vercel para que cada push a `main` con un pipeline deploy automático con git Actions o entorno de CI/CD.

## 📌 Notas

- **Parámetros** (query):  
  - `days` (entero positivo, opcional), `hours` (entero positivo, opcional), `date` (ISO UTC con `Z`, opcional).  
  - Si llegan ambos, se aplica **days → hours**. Si no llega ninguno: **400**.  
- **Errores** devuelven contrato estricto:
  ```json
  { "error": "InvalidParameters", "message": "Detalle" }
  ```
  o
  ```json
  { "error": "ServiceUnavailable", "message": "Holidays source unavailable" }
  ```
- **Luxon** para zona horaria. **America/Bogota** no usa DST, lo que simplifica conversiones.

---

👨‍💻 Proyecto escrito en **TypeScript estricto**, arquitectura simple y mantenible.
