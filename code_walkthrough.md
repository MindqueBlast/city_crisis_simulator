# City Crisis Simulator: Technical Walkthrough

This document provides a comprehensive explanation of every component in the City Crisis Simulation Dashboard. The project is split into a **Logic-Driven Backend** (Python/FastAPI) and a **Data-Visualization Frontend** (Vanilla JS/Canvas).

---

## 1. Backend Architecture (The Simulation Engine)

The backend is responsible for maintaining the "Source of Truth" for the city's status, calculating mathematical failure probabilities, and streaming updates to the user.

### `backend/graph_model.py`
**Responsibility:** Defines the topology (shape) and properties of the city.
*   **NetworkX Integration:** Uses the `barabasi_albert_graph` algorithm to generate a "Scale-Free" network, which realistically mimics how real-world infrastructure (like power grids or internet routers) are connected.
*   **Infrastructure Typing:** Assigns every node a specific `Sector` (`POWER`, `TRANSPORT`, `HEALTH`, `RESIDENTIAL`, `INDUSTRIAL`).
*   **Attributes:** Each node tracks its own `health` (0.0 to 1.0), `status` (safe, warning, danger), and `population`.

### `backend/simulation.py` (The Brain)
**Responsibility:** Calculates how a crisis "cascades" from one node to its neighbors.
*   **Tick-Based System:** The simulation runs in "Steps" or "Ticks." Every tick, the engine looks at every connection (edge).
*   **Sector Logic:**
    *   **Power Failure:** If a Power node fails, it doubles the "Vulnerability Modifier" for all connected nodes, simulating a blackout where backup systems are strained.
    *   **Health Shock:** If hospitals fail, the "Global Instability" increases, making every node in the city slightly more fragile.
*   **Diagnostic Tracking:** It records exactly which sector dealt the "killing blow" to a node, allowing the UI to display "Failure caused by Power overload."
*   **Report Generation:** When the cascade stops spreading, this file calculates the `Resilience Score` and summarizes the total population impact.

---

## 2. Communications Layer

### `backend/main.py` & `backend/websocket.py`
**Responsibility:** Orchestrates the server and handles real-time data streaming.
*   **API Endpoints:** Handles the **"Scenario Select"** commands. When you click "Run Simulation," the frontend sends a POST request here to trigger the initial failure.
*   **WebSocket Stream:** Instead of making the frontend ask "Is it broken yet?" every second, the server "pushes" the graph state 10 times per second. This ensures the animation looks fluid and low-latency.

---

## 3. Frontend Architecture (The Dashboard)

### `frontend/index.html`
**Responsibility:** The layout and structural "skeleton" of the dashboard.
*   **Layered Design:** Uses a 70/30 split. The left side is a high-performance `<canvas>` for the graph; the right side is the "Analytical Dashboard" containing metrics and the inspector.
*   **Overlay HUDs:** The Legend, System Insights, and Connection Status are absolute-positioned elements sitting "on top" of the simulation.

### `frontend/styles.css`
**Responsibility:** The "Production Polish" and Visual Identity.
*   **Glassmorphism:** Uses `backdrop-filter: blur()` and semi-transparent backgrounds to give that high-end "Mission Control" aesthetic.
*   **Color Tokens:** Defines variables for every state (e.g., `--color-danger` for red) to ensure consistency across the UI and the Canvas graph.
*   **Responsive Flow:** Uses Flexbox and Media Queries to ensure the sidebars stack properly on smaller laptop screens.

### `frontend/graph_renderer.js`
**Responsibility:** The Animation & Rendering Engine.
*   **Canvas API:** Directly draws thousands of lines and circles to the screen. It is much faster than using HTML elements (DOM) for a moving graph.
*   **Pulsing Logic:** Calculates a sine-wave (`Math.sin(timestamp)`) to make "Danger" nodes physically pulse on the screen.
*   **Interpolation:** When a node turns from Green (Safe) to Red (Danger), this file "Lerps" (Linearly Interpolates) the color so the transition looks smooth rather than a jerky snap.

### `frontend/app.js`
**Responsibility:** The Orchestrator / Controller.
*   **State Management:** It receives the raw numbers from the WebSocket and translates them into UI updates (e.g., updating the "Population Affected" counter).
*   **The Guided Tour:** Contains the logic for the step-by-step tutorial. It manually tells the Renderer to "highlight" specific nodes to teach the user.
*   **Inspector:** Handles the mouse-click logic—when you click a node, it lookups the data and builds the "Diagnostic Explanation" HTML on the fly.

---

## 4. Configuration & Deployment

### `frontend/config.js`
**Responsibility:** Environment settings.
*   Allows the developer to quickly point the frontend at a production backend URL (e.g., `https://api.my-city-sim.com`) without digging through hundreds of lines of code.

### `backend/requirements.txt`
**Responsibility:** Dependency Management.
*   Lists `fastapi`, `uvicorn`, `networkx`, and `websockets`. This allows anyone to run `pip install -r requirements.txt` and have the exact same environment as the creator.

---

## Summary of the "Failure Loop"
1. **User Action:** Clicks "Run Simulation" in **`app.js`**.
2. **Event Initialized:** **`main.py`** tells **`graph_model.py`** to break node #42.
3. **Calculating Spread:** **`simulation.py`** sees node #42 is broken; it applies "Damage" to nodes #43 and #44.
4. **Data Pushed:** **`websocket.py`** sends the new health of nodes #43 and #44 to the browser.
5. **Frame Rendered:** **`graph_renderer.js`** sees the health dropped and draws a fading ring around the nodes.
6. **Insight Generated:** **`app.js`** detects the change and logs: *"Failure spreading to Central District due to Power Grid strain."*
