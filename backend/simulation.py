class SimulationEngine:
    def __init__(self, model):
        self.model = model
        self.is_running = False
        self.tick_count = 0
        self.insights = []
        self.report = None
        self.initial_scenario = "None"
        
        # Tracking for analytics
        self.damage_sources = {"POWER": 0, "TRANSPORT": 0, "HEALTH": 0, "RESIDENTIAL": 0, "INDUSTRIAL": 0}

    def start(self, scenario="Random"):
        self.is_running = True
        self.report = None
        self.insights = [f"Simulation started: Scenario '{scenario}'"]
        self.initial_scenario = scenario
        self.damage_sources = {k: 0 for k in self.damage_sources}

    def pause(self):
        self.is_running = False
        
    def reset(self):
        self.is_running = False
        self.tick_count = 0
        self.insights = ["System isolated and reset to baseline."]
        self.report = None
        self.model.reset()
        self.damage_sources = {k: 0 for k in self.damage_sources}

    def tick(self):
        if not self.is_running:
            return None

        self.tick_count += 1
        graph = self.model.graph
        
        for u, v in graph.edges():
            graph.edges[u, v]['active_flow'] = False

        # Gather system-wide modifiers
        power_failed = sum(1 for n, d in graph.nodes(data=True) if d['type'] == 'POWER' and d['status'] == 'danger')
        health_failed = sum(1 for n, d in graph.nodes(data=True) if d['type'] == 'HEALTH' and d['status'] == 'danger')
        transport_failed = sum(1 for n, d in graph.nodes(data=True) if d['type'] == 'TRANSPORT' and d['status'] == 'danger')

        global_instability = 1.0 + (health_failed * 0.1)  # Health failure increases overall instability
        
        health_damages = {}
        damage_sources_for_nodes = {}
        active_propagation = False
        
        for u, v in graph.edges():
            node_u = graph.nodes[u]
            node_v = graph.nodes[v]
            
            # Propagation Logic: Only from infected/warning to safe/warning
            def calculate_damage(source, target, weight):
                if source['status'] not in ['warning', 'danger'] or target['status'] == 'danger':
                    return 0
                
                base_damage = weight * 0.05 * global_instability
                if source['status'] == 'danger':
                    base_damage *= 2.0
                
                if source['type'] == 'TRANSPORT' and source['status'] == 'danger':
                    base_damage *= 0.5 
                
                if power_failed > 0 and target['type'] in ['TRANSPORT', 'HEALTH']:
                    base_damage *= 1.5
                    
                return base_damage

            damage_v = calculate_damage(node_u, node_v, graph.edges[u, v]['weight'])
            if damage_v > 0:
                health_damages[v] = health_damages.get(v, 0) + damage_v
                if v not in damage_sources_for_nodes: damage_sources_for_nodes[v] = []
                damage_sources_for_nodes[v].append((node_u['type'], damage_v))
                
                self.damage_sources[node_u['type']] += damage_v
                graph.edges[u, v]['active_flow'] = True
                active_propagation = True

            damage_u = calculate_damage(node_v, node_u, graph.edges[u, v]['weight'])
            if damage_u > 0:
                health_damages[u] = health_damages.get(u, 0) + damage_u
                if u not in damage_sources_for_nodes: damage_sources_for_nodes[u] = []
                damage_sources_for_nodes[u].append((node_v['type'], damage_u))
                
                self.damage_sources[node_v['type']] += damage_u
                graph.edges[u, v]['active_flow'] = True
                active_propagation = True

        # Apply damages
        new_dangers = 0
        for node_id, damage in health_damages.items():
            prev = graph.nodes[node_id]['health']
            graph.nodes[node_id]['health'] = max(0.0, prev - damage)
            
            causes = damage_sources_for_nodes.get(node_id, [])
            if causes:
                # Find the type that dealt the most damage to this node
                causes.sort(key=lambda x: x[1], reverse=True)
                primary_cause = causes[0][0]
                graph.nodes[node_id]['failure_reason'] = f"Cascading load from {primary_cause} infrastructure"
            
            # State transitions
            curr = graph.nodes[node_id]['health']
            if curr == 0.0 and prev > 0.0:
                graph.nodes[node_id]['status'] = 'danger'
                new_dangers += 1
            elif curr < 0.6 and prev >= 0.6:
                graph.nodes[node_id]['status'] = 'warning'

        # Generate Real-time Insights (max 3)
        current_insights = []
        if power_failed > 2:
            current_insights.append("Critical power infrastructure failure is severely amplifying node vulnerability.")
        elif power_failed > 0:
            current_insights.append("Power grid fluctuations detected. Transport and health nodes are at risk.")
            
        if transport_failed > 2:
            current_insights.append("Widespread transport gridlock. Propagation speed is slowing but network isolation is increasing.")
            
        if health_failed > 0:
            current_insights.append("Medical response capacity degraded. Overall system instability is accelerating.")

        most_damaging = max(self.damage_sources, key=self.damage_sources.get)
        if self.damage_sources[most_damaging] > 0:
            current_insights.append(f"{most_damaging.capitalize()} sector failures are currently the primary vector for cascading spread.")

        self.insights = current_insights[:3]

        # End condition: if propagation has stopped completely but there are danger nodes
        total_danger = sum(1 for n, d in graph.nodes(data=True) if d['status'] == 'danger')
        if not active_propagation and self.tick_count > 1 and total_danger > 0:
            self.generate_report()
            self.is_running = False

        state = {
            "type": "update",
            "tick": self.tick_count,
            "graph": self.model.to_dict(),
            "insights": self.insights,
            "report": self.report
        }
        return state

    def generate_report(self):
        graph = self.model.graph
        affected_pop = sum(d['population'] for n, d in graph.nodes(data=True) if d['status'] == 'danger')
        total_pop = sum(d['population'] for n, d in graph.nodes(data=True))
        
        most_vulnerable_type = "None"
        vuln_counts = {}
        for n, d in graph.nodes(data=True):
            if d['status'] == 'danger':
                vuln_counts[d['type']] = vuln_counts.get(d['type'], 0) + 1
        if vuln_counts:
            most_vulnerable_type = max(vuln_counts, key=vuln_counts.get)
            
        chain = "Initial failure "
        if self.insights:
            chain += "led to cascading collapse. " + " ".join(self.insights[:2])
        else:
            chain += "was contained successfully."
            
        resilience_score = 100 - int((affected_pop / total_pop) * 100) if total_pop > 0 else 0

        self.report = {
            "affected_population": f"{affected_pop:,} ({100-resilience_score}%)",
            "most_vulnerable": most_vulnerable_type,
            "origin": self.initial_scenario,
            "chain": chain,
            "resilience_score": resilience_score
        }
