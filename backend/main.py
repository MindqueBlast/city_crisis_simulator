import asyncio
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from graph_model import CityGraphModel
from simulation import SimulationEngine
from websocket import ConnectionManager

app = FastAPI(title="City Crisis Simulator API")

# Allow requests from Vercel (and anywhere for ease of deployment)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize singletons
model = CityGraphModel()
simulation = SimulationEngine(model)
manager = ConnectionManager()

# Background task for the simulation loop
async def simulation_loop():
    while True:
        if simulation.is_running:
            simulation.tick()
            state = {
                "type": "update",
                "tick": simulation.tick_count,
                "graph": model.to_dict()
            }
            await manager.broadcast(state)
        await asyncio.sleep(1.0) # 1 Tick per second

@app.on_event("startup")
async def startup_event():
    asyncio.create_task(simulation_loop())

@app.get("/status")
def get_status():
    return {
        "is_running": simulation.is_running,
        "tick_count": simulation.tick_count,
        "nodes_count": len(model.graph.nodes)
    }

class ScenarioRequest(BaseModel):
    scenario: str

@app.post("/start_scenario")
def start_scenario(req: ScenarioRequest):
    # Reset first
    simulation.reset()
    
    scenario = req.scenario
    if scenario == "Power Grid Cascade":
        model.trigger_crisis_by_type("POWER")
    elif scenario == "Transport Gridlock":
        model.trigger_crisis_by_type("TRANSPORT")
    elif scenario == "Health Sector Collapse":
        model.trigger_crisis_by_type("HEALTH")
    else:
        model.trigger_random_crisis()
        
    simulation.start(scenario)
    return {"message": f"Scenario {scenario} started"}

@app.post("/pause")
def pause_simulation():
    simulation.pause()
    return {"message": "Simulation paused"}

@app.post("/reset")
def reset_simulation():
    simulation.reset()
    return {"message": "Simulation reset"}

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        # Send initial state immediately upon connection
        await websocket.send_json({
            "type": "init",
            "graph": model.to_dict()
        })
        while True:
            # Keep connection alive
            data = await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)
