# 4. Proyecto en CODESYS V3.5

## 4.1 Instalación

1. Descarga **CODESYS Development System V3.5** (SP19 o posterior) desde la CODESYS Store
   (gratuito, requiere cuenta).
2. Incluye **CODESYS Control Win V3 x64** (PLC virtual). Al terminar, en la bandeja de Windows
   aparece *CODESYS Control Win SysTray*: clic derecho > **Start PLC**.
3. Si te pide usuario al conectar por primera vez, crea uno (ej. `admin`). Anótalo: lo usarás
   también para OPC UA.

## 4.2 Crear el proyecto

1. **File > New Project > Standard project**, nombre `SmartFactory`, guárdalo en `plc/codesys/project/`.
2. Device: **CODESYS Control Win V3 x64**. Lenguaje de PLC_PRG: **Structured Text (ST)**.
3. En *Task Configuration > MainTask*: tipo cíclico, **10 ms**.

## 4.3 Modbus TCP con Factory I/O (opción A, recomendada)

Probado en CODESYS V3.5 SP22. En versiones nuevas el "esclavo" se llama **servidor**.

1. **Conectar con el PLC virtual:** doble clic en *Device* > *Ajustes de comunicación* >
   **Examinar red**, elige tu PC y pulsa Enter hasta que el círculo quede verde. La primera vez
   pide crear un usuario (grupo *Administrator*).
2. Clic derecho en **Device > Agregar dispositivo > Adaptadores de bus de campo > Ethernet Adapter > Ethernet**.
   Doble clic en *Ethernet* > **Browse…** y elige el adaptador con IP (Wi-Fi o cable). No marques
   *Ajustar las configuraciones del sistema operativo*.
3. Clic derecho en **Ethernet > Agregar dispositivo > Modbus > Dispositivo servidor TCP Modbus >
   ModbusTCP Server Device**. (Si solo aparece *Modbus COM Port*, el destino seleccionado es *Device* y no *Ethernet*.)
4. Pestaña **General** del servidor:

| Campo | Valor |
|---|---|
| Puerto del servidor | `502` |
| Unir a adaptador | desmarcado (escucha en todas las interfaces; Factory I/O puede usar `127.0.0.1`) |
| Registros Holding | `2` (%IW), *De escritura* desmarcado |
| Registro de entrada | `2` (%QW; SP22 no acepta 1, el segundo queda libre) |
| Áreas de bits discretos | marcado: **Bobinas `34`** (%IX), **Entradas discretas `32`** (%QX) |
| Direcciones de inicio | todas en `0` |

5. **No hace falta mapear canal por canal:** `GVL_IO` fija cada variable a su dirección con `AT`
   (Bobinas → `%IX4.0…%IX8.1`, Holding → `%IW0…1`, Entradas discretas → `%QX4.0…%QX7.7`,
   Registro de entrada 0 → `%QW0`). Comprueba en la pestaña **Asignación E/S** que CODESYS asignó
   esas mismas direcciones (*Bobinas[0]* = `%IB4`, *Entradas discretas[0]* = `%QB4`). Si fueran otras,
   ajusta `PLC_BASE` en `hmi/public/js/iomap.js` y las `AT` de `GVL_IO`, y ejecuta `npm test`.
6. En **Asignación E/S**, *Actualizar siempre las variables* → **Activado 2 (siempre en la tarea de ciclo del bus)**.

### Opción B (si tu versión no tiene áreas de bits)

Invierte los roles: Factory I/O como **Modbus TCP/IP Server** y en CODESYS
**Modbus TCP Master > Modbus TCP Slave** (IP de Factory I/O, puerto 502):

| Canal | Función | Offset | Longitud | Mapear a |
|---|---|---|---|---|
| Sensores | Read Discrete Inputs (FC02) | 0 | 34 | `GVL_IO.xFio_Running … xS15_GreenBases` |
| Avance MC | Read Input Registers (FC04) | 0 | 2 | `GVL_IO.iMC1_Progress`, `iMC2_Progress` |
| Actuadores | Write Multiple Coils (FC15) | 0 | 32 | `GVL_IO.xE1_EmitGreen … xLamp_Stop` |
| Display | Write Multiple Registers (FC16) | 0 | 1 | `GVL_IO.iDisplay` |

El programa no cambia: solo cambia el mapeo hacia `GVL_IO`.

## 4.4 Importar el código

**Forma rápida (recomendada):** con el proyecto guardado en `plc/codesys/project/`, ejecuta
*Herramientas > Scripting > Ejecutar archivo de script…* y elige `plc/codesys/importar_codesys.py`.
Crea las carpetas y los 26 objetos y reemplaza `PLC_PRG`. Si cambias un `.st`, vuelve a
ejecutarlo: actualiza sin duplicar.

**Forma manual:** el código fuente está en `plc/codesys/`. Crea los objetos **en este orden** (clic derecho en
*Application > Add Object*) y pega el contenido de cada archivo:

| Orden | Carpeta | Tipo de objeto | Archivos |
|---|---|---|---|
| 1 | `01_DUT` | DUT (Enumeration) | `E_MachineState`, `E_Color`, `E_Branch`, `E_SorterStep`, `E_PusherStep`, `E_AlarmClass` |
| 2 | `01_DUT` | DUT (Structure) | `ST_Alarm`, `ST_Fifo` |
| 3 | `02_GVL` | Global Variable List | `GVL_Param` (primero: lo usan los demás), `GVL_IO`, `GVL_HMI`, `GVL_Alarm` |
| 4 | `03_FUN` | POU > Function | `FC_ColorFromSensors`, `FC_FifoPush`, `FC_FifoPop`, `FC_FifoClear`, `FC_FifoPack` |
| 5 | `04_FB` | POU > Function Block | `FB_Pusher`, `FB_Conveyor`, `FB_FeederStation`, `FB_WheelSorter`, `FB_MachiningCenter`, `FB_ColorDiverter`, `FB_AlarmManager`, `FB_Kpi` |
| 6 | `05_PRG` | Reemplaza el contenido de `PLC_PRG` | `PLC_PRG` |

En POUs y FBs el editor tiene dos partes: **todo hasta el último `END_VAR` va arriba**
(declaración) y **el resto va abajo** (implementación). En DUTs y GVLs se pega todo en un panel.

Compila con **F11**: debe quedar con 0 errores. `FB_FeederStation` y `FB_ColorDiverter` usan
`FB_Pusher`, por eso este va primero.

## 4.5 OPC UA para el tablero

Probado en CODESYS V3.5 SP22 con gestion de usuarios activa (usuario `admin`).

1. Clic derecho en *Application > Agregar objeto > Configuracion de simbolos*, marca
   **Compatible con caracteristicas OPC UA** (diseno optimizado).
2. Pulsa **Crear** y marca `GVL_HMI`, `GVL_IO`, `GVL_Param` y `GVL_Alarm` (lectura/escritura por defecto).
3. Compila, inicia sesion con **descarga** y F5. El servidor queda en `opc.tcp://localhost:4840`.
4. **Certificado del servidor:** *Ver > Pantalla de seguridad > Dispositivos > Device*, selecciona
   **Servidor OPC UA (no disponible)** y pulsa **Crear nuevo certificado**. Reinicia el PLC
   (bandeja: Stop PLC / Start PLC). Sin certificado el servidor no ofrece ningun inicio de sesion
   y con gestion de usuarios SP22 solo acepta usuario y contrasena por canal cifrado.
5. En `hmi/.env`: `OPCUA_USER=admin`, `OPCUA_PASSWORD=...`, `OPCUA_SECURITY=signencrypt`.
6. `node src/opcua-endpoints.js` lista lo que ofrece el servidor (debe aparecer
   `SignAndEncrypt / Basic256Sha256 -> UserName`).
7. `npm run browse`: la primera vez falla con `BadSecurityChecksFailed`. En la Pantalla de seguridad,
   *Certificados > En cuarentena*, arrastra **NodeOPCUA-Client** a **De confianza** y repite.
   Debe listar el dispositivo `CODESYS Control Win V3 x64`.
8. `npm start` y abre <http://localhost:3000>.

## 4.6 Ejecutar

1. Inicia el PLC virtual (SysTray > Start PLC).
2. En CODESYS: **Online > Login** (Alt+F8), acepta la descarga y luego **Start** (F5).
3. En Factory I/O: Play y Connect en el driver.
4. Selector en **Auto**, pulsa **Reset** si hay alarmas y luego **Start**.
5. En otra terminal: `cd hmi && npm start` y abre <http://localhost:3000>.

## 4.7 WebVisu (HMI integrado, opcional)

Además del tablero web puedes crear una pantalla nativa: *Application > Add Object > Visualization*.
Enlaza botones a `GVL_HMI.xCmdStart`, `xCmdStop`, `xCmdReset` (tipo *Tap*, valor TRUE), lámparas a
`GVL_IO.xLamp_*` y textos a `GVL_HMI.udiTotal`, `udiGreenLids`, `rPPM`, `rUtilMC1`. Se abre en
`http://localhost:8080/webvisu.htm`. Así cumples el requisito de HMI incluso sin Node.js.

## 4.8 Qué mirar en línea durante el video

| Variable | Qué demuestra |
|---|---|
| `PLC_PRG.eState` | Máquina de estados |
| `PLC_PRG.iTurn`, `afbFeed[k].xReady`, `axAwaitDrop` | Unión de las dos fajas y confirmación con S5 |
| `PLC_PRG.fbSorter.eStep`, `fbSorter.axNextToBases` | Secuencia del sorter y regla por color |
| `PLC_PRG.aBranch[1].iCount`, `aeMcColor` | Seguimiento de colores por rama y en cada máquina |
| `PLC_PRG.afbMC[1].rUtilization` | Cuello de botella (MC1 cerca del 100 %) |
| `GVL_Alarm.aAlarm` | Alarmas enclavadas y conteo de ocurrencias |

## 4.9 Problemas comunes

| Síntoma | Causa probable | Solución |
|---|---|---|
| Arranca en emergencia y no sale | Emergencia o Stop configurados como NA | Cambia `ESTOP_IS_NC` / `STOP_IS_NC` en `GVL_Param` |
| Factory I/O no conecta | PLC detenido o firewall | Start PLC en la bandeja; permite el puerto 502 |
| Las tapas van a la rama de bases | Escena espejada | `GVL_Param.xLidsOnLeft := FALSE` |
| Alarma 10 (S5 no confirma) | S5 mal ubicado o pusher corto | Ubica S5 donde cae la pieza; revisa `tFeederCenter` |
| Alarma 11 (pieza no identificada) | Emisor con otro tipo de pieza, o S6.1/S6.2 mal configurados | E1 solo *Green raw material*, E2 solo *Blue raw material*; visión en *Green/Blue Raw Material* |
| Alarma 12 (sorter) | La rama destino no avanza o S7 mal ubicado | Revisa M4/M5 y S7; sube `tSorterTimeout` |
| Y03/Y04 no empujan el verde | Visión en el tipo equivocado | S10 = *Green Product Lid*, S11 = *Green Product Base* |
| Error de compilación en `TO_INT(eState)` | Versión antigua con enums estrictos | Quita `{attribute 'strict'}` de los DUT de enumeración |
| El tablero no encuentra `GVL_HMI` | Falta Symbol Configuration con OPC UA | Paso 4.5 y `npm run browse` |
| `Cannot find USERNAME/ANONYMOUS user token policy` | El servidor OPC UA no tiene certificado | Paso 4.5.4 (crear certificado y reiniciar el PLC) |
| `BadSecurityChecksFailed` | CODESYS no confia en el certificado del tablero | Paso 4.5.7 (mover de cuarentena a confianza) |
