# Smart Factory: a sorting and machining cell with a digital twin

**English** · [Español](README.es.md) · [![CI](https://github.com/Q3son/Concurso_PLC/actions/workflows/ci.yml/badge.svg)](https://github.com/Q3son/Concurso_PLC/actions/workflows/ci.yml)

<a href="https://q3son.github.io/demos/smart-factory/?view=3d"><picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/img/demo-still.webp"><img src="docs/img/demo.webp" width="100%" alt="Operator dashboard of the cell: conveyors carry green and blue cubes to two machining centers until someone presses the emergency stop and everything halts"></picture></a>

PLC program, operator dashboard and digital twin of a cell that sorts parts by color and machines them into lids and bases. Built by a student team for the Smart Factory Challenge at HRFEST 2026.

**[Run it in your browser](https://q3son.github.io/demos/smart-factory/?view=3d)**: start the line, jam a pusher, press the emergency stop. Nothing to install.

| | |
| --- | --- |
| **28 sensors, 26 actuators** | One virtual PLC runs the whole cell, written entirely in Structured Text (IEC 61131-3) |
| **About 3.4 products per minute** | Sustained in the Factory I/O plant: 67 products in 20 minutes ([analysis, in Spanish](docs/09-optimizacion.md)) |
| **24 latched alarms** | Each one tells the operator its cause and what to do. The cell only restarts once the cause is gone |
| **25 automated tests** | They run on every push and check that the PLC code and the digital twin still agree |

## How it works

1. Two emitters feed green parts on one belt and blue parts on another. Two pushers take turns moving them to the main belt, and a sensor confirms each drop.
2. Vision sensors read the color. A wheel sorter sends the first part of each color to **lids**, the next one to **bases**, and keeps alternating.
3. Two machining centers make the lids and the bases.
4. At the exit, blue products go straight and a pusher diverts the green ones. Four capacitive sensors count every lid and base by color.

<img src="docs/img/plano-celda.png" width="100%" alt="Floor plan of the cell with the code of each conveyor, pusher, sensor and machine">

## Architecture

```mermaid
flowchart LR
  FIO["Factory I/O<br/>virtual plant"] <-- "Modbus TCP<br/>34 inputs, 32 outputs" --> PLC["CODESYS Control Win<br/>main program + 8 function blocks"]
  PLC <-- "OPC UA" --> SRV["Node.js<br/>server"]
  SRV <-- "WebSocket" --> WEB["Web dashboard<br/>2D, 3D, KPIs"]
  ARD["Arduino<br/>physical buttons"] -. "USB serial" .-> SRV
  TWIN["Digital twin<br/>control.js + plant.js"] -. "same rules, checked by tests" .-> PLC
```

The dashboard has two sources. With the PLC connected, it shows the plant live over OPC UA. Without it, the digital twin simulates both the plant and the controller, which is what the browser demo does.

## Decisions worth a look

- **The twin cannot drift from the PLC in silence.** [Tests](hmi/tests/consistency.test.js) read the `.st` files and compare names, Modbus addresses, parameters and alarms with the dashboard.
- **Safety fails closed.** The stop and emergency stop buttons use normally closed contacts, so a cut wire stops the cell.
- **No magic numbers.** Every time and capacity lives in one [parameter list](plc/codesys/02_GVL/GVL_Param.st).
- **Balanced machines.** Alternating the feed to both machining centers keeps them busy 96% and 90% of the time.

## Run it on your computer

You need [Node.js 18 or later](https://nodejs.org).

```bash
git clone https://github.com/Q3son/Concurso_PLC.git
cd Concurso_PLC/hmi
npm install
npm run demo
```

Open [localhost:3000](http://localhost:3000) and switch to **Gemelo 3D**. The dashboard is in Spanish. Run `npm test` for the test suite.

To run it against the real PLC program you also need CODESYS V3.5 and Factory I/O. These guides are in Spanish: [build the scene](docs/03-escena-factoryio.md), [set up CODESYS](docs/04-codesys.md). Then:

```bash
cp .env.example .env      # Windows: copy .env.example .env
npm start                 # connects to opc.tcp://localhost:4840
```

## Find your way around

| Folder | What is inside |
| --- | --- |
| [`plc/codesys`](plc/codesys) | Structured Text source and the CODESYS project |
| [`hmi`](hmi) | Dashboard, digital twin, OPC UA client and tests |
| [`factoryio`](factoryio) | The virtual plant |
| [`arduino`](arduino/panel_fisico) | Optional physical button panel |
| [`docs`](docs) | Architecture, I/O map, test protocol and diagrams (in Spanish) |
| [`tools`](tools) | Scripts that draw the plans and the I/O map from the code |

## Built with

CODESYS V3.5, Structured Text, Factory I/O, Modbus TCP, OPC UA, Node.js, WebSocket, Three.js, Arduino and GitHub Actions.

## Credits

Team project for the Smart Factory Challenge, HRFEST 2026. Maintained by [Edson Subia](https://github.com/Q3son), who also takes [freelance and remote work](https://q3son.github.io). Contributions are welcome: see the [guide](CONTRIBUTING.md) and the [changelog](CHANGELOG.md). [MIT license](LICENSE).
