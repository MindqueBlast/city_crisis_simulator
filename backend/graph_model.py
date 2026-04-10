import networkx as nx
import random
import math

NODE_TYPES = ["POWER", "TRANSPORT", "HEALTH", "RESIDENTIAL", "INDUSTRIAL"]

class CityGraphModel:
    def __init__(self, num_nodes=50, m_edges=2):
        self.graph = nx.barabasi_albert_graph(num_nodes, m_edges)
        self.initialize_attributes()

    def initialize_attributes(self):
        pos = nx.spring_layout(self.graph, iterations=100, seed=42)
        
        max_x = max(p[0] for p in pos.values())
        min_x = min(p[0] for p in pos.values())
        max_y = max(p[1] for p in pos.values())
        min_y = min(p[1] for p in pos.values())
        
        # Distribute node types somewhat logically or randomly
        # We ensure at least a few of each type exist.
        districts_map = {
            "POWER": ["Central Grid", "Nuclear Plant", "Substation", "Generator Hub"],
            "TRANSPORT": ["Central Station", "Transport Hub", "Highway Interchange", "Metro Hub"],
            "HEALTH": ["General Hospital", "Medical Sector", "Trauma Center"],
            "RESIDENTIAL": ["Downtown Loop", "Suburbs", "Residential Checkpoint", "High-rise Block"],
            "INDUSTRIAL": ["Tech Park", "Industrial Zone", "Financial Block", "Commercial Hub", "Harbor port"]
        }
        
        for node in self.graph.nodes():
            x = (pos[node][0] - min_x) / (max_x - min_x)
            y = (pos[node][1] - min_y) / (max_y - min_y)
            
            x = 0.1 + (0.8 * x)
            y = 0.1 + (0.8 * y)
            
            self.graph.nodes[node]['x'] = x
            self.graph.nodes[node]['y'] = y
            self.graph.nodes[node]['status'] = 'safe'
            self.graph.nodes[node]['health'] = 1.0
            
            # Determine type
            num = random.random()
            if num < 0.1: ntype = "POWER"
            elif num < 0.25: ntype = "HEALTH"
            elif num < 0.45: ntype = "TRANSPORT"
            elif num < 0.75: ntype = "RESIDENTIAL"
            else: ntype = "INDUSTRIAL"
            
            self.graph.nodes[node]['type'] = ntype
            self.graph.nodes[node]['name'] = f"{random.choice(districts_map[ntype])} {node}"
            self.graph.nodes[node]['population'] = random.randint(1000, 150000)
            
        for u, v in self.graph.edges():
            self.graph.edges[u, v]['weight'] = random.uniform(0.2, 1.0)
            self.graph.edges[u, v]['active_flow'] = False

    def trigger_crisis_at_node(self, node_id):
        if node_id in self.graph:
            self.graph.nodes[node_id]['status'] = 'danger'
            self.graph.nodes[node_id]['health'] = 0.0

    def trigger_crisis_by_type(self, node_type):
        candidates = [n for n, d in self.graph.nodes(data=True) if d['type'] == node_type]
        if candidates:
            self.trigger_crisis_at_node(random.choice(candidates))
            
    def trigger_random_crisis(self):
        node_id = random.choice(list(self.graph.nodes()))
        self.trigger_crisis_at_node(node_id)

    def reset(self):
        for node in self.graph.nodes():
            self.graph.nodes[node]['status'] = 'safe'
            self.graph.nodes[node]['health'] = 1.0
        for u, v in self.graph.edges():
            self.graph.edges[u, v]['active_flow'] = False

    def to_dict(self):
        return {
            "nodes": [
                {"id": str(n), **self.graph.nodes[n]} for n in self.graph.nodes()
            ],
            "edges": [
                {"source": str(u), "target": str(v), **self.graph.edges[u, v]} 
                for u, v in self.graph.edges()
            ]
        }
