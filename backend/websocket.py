import json
from typing import List
from fastapi import WebSocket

class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        self.active_connections.remove(websocket)

    async def broadcast(self, message: dict):
        str_msg = json.dumps(message)
        for connection in self.active_connections:
            try:
                await connection.send_text(str_msg)
            except Exception:
                # Handle disconnected clients gracefully if not caught by disconnect
                pass
