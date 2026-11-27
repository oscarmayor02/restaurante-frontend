# pedidos-web

Frontend del sistema de pedidos. Angular 21 (standalone, signals, sin Zone.js).

## Arrancar

```bash
npm install
npm start          # http://localhost:4200, usa el backend en http://localhost:8080
npm run build      # producción en dist/pedidos-web/browser
```

La URL del backend está en `src/environments/`. En producción, lo más simple es servir
este build desde el mismo dominio que el backend (entonces no hay que cambiar nada).

## Pantallas

| Ruta | Quién | Qué hace |
|---|---|---|
| `/entrar` | Cada equipo | Vincula el equipo con el código de 6 dígitos y muestra "¿Quién va a usar este equipo?" |
| `/admin` | Administrador | Entrar con correo y clave desde cualquier lugar |
| `/cambiar-clave` | Administrador | Obligatorio la primera vez |
| `/app/salon` | Mesero, caja, admin | Mesas, tomar pedido con notas, cambiar/juntar mesa, avisos de "mesa lista" |
| `/app/cocina` | Cocina, admin | Comandas en orden con cronómetro, "Pedido listo" con opción de deshacer |
| `/app/domicilios` | Caja, domiciliario, admin | Ingresar pedido de WhatsApp, agregar productos, salió / entregado |
| `/app/caja` | Caja, admin | Cuentas, cobrar e imprimir recibo, reimprimir, anular con PIN |
| `/app/administracion` | Admin | Ventas día/semana/mes, por hora, método, categoría, mesero, anulaciones, imprimir cierre |
| `/app/ajustes` | Admin | Negocio, mesas, empleados, carta (y cargar JSON), vincular/desvincular equipos |
| `/plataforma` | Tú | Crear restaurantes, credenciales, suspender, mensualidades y cobros |

## Imprimir

El recibo y el cierre del día salen en formato tirilla de 80 mm. Para que el PC de caja
imprima directo, sin el cuadro de diálogo, abra Chrome con:

```
chrome.exe --kiosk-printing http://la-direccion-del-sistema
```

y deje la impresora térmica como predeterminada en Windows.
