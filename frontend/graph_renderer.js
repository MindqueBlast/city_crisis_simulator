class GraphRenderer {
    constructor(canvasId, onClick, onHover) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.nodes = new Map();
        this.edges = [];
        this.animationFrameId = null;
        
        this.onClick = onClick;
        this.onHover = onHover;
        this.hoveredNodeId = null;
        this.selectedNodeId = null;
        this.tutorialHighlights = { nodes: [], edges: [] };
        
        this.resize();
        window.addEventListener('resize', () => this.resize());
        
        this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        this.canvas.addEventListener('click', (e) => this.handleClick(e));
        
        this.startLoop();
    }

    resize() {
        const dpr = window.devicePixelRatio || 1;
        const rect = this.canvas.parentElement.getBoundingClientRect();
        this.canvas.width = rect.width * dpr;
        this.canvas.height = rect.height * dpr;
        this.ctx.scale(dpr, dpr);
        this.width = rect.width;
        this.height = rect.height;
    }
    
    getMousePos(e) {
        const rect = this.canvas.getBoundingClientRect();
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        };
    }
    
    findNodeAt(x, y) {
        for (let [id, node] of this.nodes) {
            const nx = node.x * this.width;
            const ny = node.y * this.height;
            const dist = Math.hypot(nx - x, ny - y);
            if (dist <= CONFIG.GRAPH.nodeRadius + 5) {
                return id;
            }
        }
        return null;
    }

    handleMouseMove(e) {
        const pos = this.getMousePos(e);
        const hovered = this.findNodeAt(pos.x, pos.y);
        if (hovered !== this.hoveredNodeId) {
            this.hoveredNodeId = hovered;
            this.canvas.style.cursor = hovered ? 'pointer' : 'crosshair';
            if(this.onHover) {
                this.onHover(hovered ? this.nodes.get(hovered) : null, e.clientX, e.clientY);
            }
        } else if (hovered && this.onHover) {
            this.onHover(this.nodes.get(hovered), e.clientX, e.clientY);
        }
    }
    
    handleClick(e) {
        const pos = this.getMousePos(e);
        const clicked = this.findNodeAt(pos.x, pos.y);
        this.selectedNodeId = clicked;
        if(this.onClick) {
            this.onClick(clicked ? this.nodes.get(clicked) : null);
        }
    }

    setTutorialHighlights(nodes, edges) {
        this.tutorialHighlights = { nodes: nodes || [], edges: edges || [] };
    }

    updateData(graphData) {
        this.edges = graphData.edges;

        graphData.nodes.forEach(apiNode => {
            if (!this.nodes.has(apiNode.id)) {
                this.nodes.set(apiNode.id, {
                    ...apiNode,
                    displayColor: CONFIG.COLORS[apiNode.status],
                    pulsePhase: Math.random() * Math.PI * 2
                });
            } else {
                const node = this.nodes.get(apiNode.id);
                node.targetColor = CONFIG.COLORS[apiNode.status];
                node.status = apiNode.status;
                node.health = apiNode.health;
                node.name = apiNode.name;
                node.population = apiNode.population;
                node.type = apiNode.type;
                node.failure_reason = apiNode.failure_reason;
            }
        });
        
        if(this.selectedNodeId && this.onClick) {
            this.onClick(this.nodes.get(this.selectedNodeId));
        }
    }

    hexToRgb(hex) {
        let shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
        hex = hex.replace(shorthandRegex, function(m, r, g, b) { return r + r + g + g + b + b; });
        let result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? { r: parseInt(result[1], 16), g: parseInt(result[2], 16), b: parseInt(result[3], 16) } : null;
    }

    lerpColor(colorA, colorB, amount) { 
        const ca = typeof colorA === 'string' && colorA.startsWith('#') ? this.hexToRgb(colorA) : this.hexToRgb(CONFIG.COLORS.safe);
        const cb = typeof colorB === 'string' && colorB.startsWith('#') ? this.hexToRgb(colorB) : this.hexToRgb(CONFIG.COLORS.safe);
        if(!ca || !cb) return colorA;
        const r = Math.round(ca.r + (cb.r - ca.r) * amount);
        const g = Math.round(ca.g + (cb.g - ca.g) * amount);
        const b = Math.round(ca.b + (cb.b - ca.b) * amount);
        return `rgb(${r}, ${g}, ${b})`;
    }

    draw() {
        this.ctx.clearRect(0, 0, this.width, this.height);
        const timestamp = performance.now();

        // 1. Draw Edges
        this.edges.forEach(edge => {
            const source = this.nodes.get(edge.source);
            const target = this.nodes.get(edge.target);
            if (!source || !target) return;

            const sx = source.x * this.width;
            const sy = source.y * this.height;
            const tx = target.x * this.width;
            const ty = target.y * this.height;

            const isHighlighted = this.tutorialHighlights.edges.includes(edge.source + "-" + edge.target) || 
                                  this.tutorialHighlights.edges.includes(edge.target + "-" + edge.source);

            this.ctx.beginPath();
            this.ctx.moveTo(sx, sy);
            this.ctx.lineTo(tx, ty);

            if (edge.active_flow) {
                const dashOffset = timestamp * -0.05;
                this.ctx.setLineDash([10, 10]);
                this.ctx.lineDashOffset = dashOffset;
                this.ctx.strokeStyle = CONFIG.COLORS.warning; // Flow is yellow now
                this.ctx.lineWidth = CONFIG.GRAPH.edgeActiveWidth;
                this.ctx.shadowBlur = 10;
                this.ctx.shadowColor = CONFIG.COLORS.warning;
            } else {
                this.ctx.setLineDash([]);
                this.ctx.strokeStyle = isHighlighted ? '#ffffff' : CONFIG.COLORS.edge_idle;
                this.ctx.lineWidth = CONFIG.GRAPH.edgeWidth * Math.max(0.5, edge.weight);
                if (isHighlighted) {
                    this.ctx.shadowBlur = 15;
                    this.ctx.shadowColor = '#ffffff';
                    this.ctx.lineWidth = 3;
                } else {
                     this.ctx.shadowBlur = 0;
                }
                if (source.status === 'danger' && target.status === 'danger' && !isHighlighted) {
                    this.ctx.strokeStyle = '#555555';
                }
            }
            this.ctx.stroke();
            this.ctx.shadowBlur = 0; 
            this.ctx.setLineDash([]); 
        });

        // 2. Draw Nodes
        this.nodes.forEach(node => {
            const x = node.x * this.width;
            const y = node.y * this.height;
            
            if (node.targetColor && node.displayColor !== node.targetColor) {
               node.displayColor = this.lerpColor(node.displayColor, node.targetColor, 0.05);
               if (Math.abs(this.hexToRgb(node.targetColor)?.r - this.hexToRgb(node.displayColor)?.r) < 2) {
                   node.displayColor = node.targetColor;
               }
            } else if (!node.displayColor) {
               node.displayColor = node.targetColor || CONFIG.COLORS.safe;
            }

            node.pulsePhase += 0.05;
            let currentRadius = CONFIG.GRAPH.nodeRadius;
            
            if (node.status === 'warning' || node.status === 'danger') {
                currentRadius += Math.sin(node.pulsePhase) * 2;
            }
            
            const isHovered = this.hoveredNodeId === node.id;
            const isSelected = this.selectedNodeId === node.id;
            const isHighlight = this.tutorialHighlights.nodes.includes(node.id);
            
            if (isHovered || isSelected || isHighlight) {
                 this.ctx.beginPath();
                 this.ctx.arc(x, y, currentRadius + 8, 0, Math.PI * 2);
                 this.ctx.strokeStyle = isHighlight ? '#ffffff' : 'rgba(255,255,255, 0.6)';
                 this.ctx.lineWidth = isHighlight ? 2 : 1;
                 if (isHighlight) {
                     this.ctx.setLineDash([5, 5]);
                     this.ctx.lineDashOffset = timestamp * -0.02;
                 } else {
                     this.ctx.setLineDash([]);
                 }
                 this.ctx.stroke();
                 this.ctx.setLineDash([]);
            }

            const typeColor = CONFIG.COLORS['type_' + (node.type || 'residential').toLowerCase()];

            // Inner circle is TYPE
            this.ctx.beginPath();
            this.ctx.arc(x, y, currentRadius, 0, Math.PI * 2);
            this.ctx.fillStyle = typeColor;
            
            // Outer glow is STATUS
            this.ctx.shadowBlur = CONFIG.GRAPH.nodeGlow;
            this.ctx.shadowColor = node.displayColor;
            
            // Draw
            this.ctx.fill();
            this.ctx.shadowBlur = 0;
            
            // Status Ring Overlap
            this.ctx.beginPath();
            this.ctx.arc(x, y, currentRadius + 1.5, 0, Math.PI * 2);
            this.ctx.strokeStyle = node.displayColor;
            this.ctx.lineWidth = 3;
            this.ctx.stroke();

            // Health bar arc over it
            if (node.health < 1.0 && node.health > 0.0) {
                this.ctx.beginPath();
                this.ctx.arc(x, y, currentRadius + 5, -Math.PI/2, (-Math.PI/2) + (Math.PI * 2 * node.health));
                this.ctx.strokeStyle = CONFIG.COLORS.safe;
                this.ctx.lineWidth = 1.5;
                this.ctx.stroke();
            }
        });
    }

    startLoop() {
        const loop = () => {
            this.draw();
            this.animationFrameId = requestAnimationFrame(loop);
        };
        loop();
    }
}
