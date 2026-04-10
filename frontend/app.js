let socket = null;
let renderer = null;

// DOM Elements
const connectionStatus = document.getElementById('connection-status');
const pulseDot = document.querySelector('.pulse-dot');
const metricTick = document.getElementById('metric-tick');
const metricDanger = document.getElementById('metric-danger');

const logFeed = document.getElementById('log-feed');
const inspectorContent = document.getElementById('inspector-content');
const hoverTooltip = document.getElementById('hover-tooltip');
const uiTooltip = document.getElementById('ui-tooltip');
const reportModal = document.getElementById('report-modal');

// UI Tracking
let lastNodesState = new Map(); 
let currentTick = 0;

function logSystemMessage(msg, severity = 'safe') {
    const entry = document.createElement('div');
    entry.className = `log-entry ${severity}`;
    const timestamp = new Date().toLocaleTimeString('en-US', {hour12:false, hour: "numeric", minute: "numeric", second: "numeric"});
    entry.textContent = `[${timestamp}] ${msg}`;
    logFeed.prepend(entry);
    
    if(logFeed.children.length > 50) {
        logFeed.removeChild(logFeed.lastChild);
    }
}

function updateConnectionStatus(isConnected) {
    if (isConnected) {
        connectionStatus.textContent = "CONNECTED";
        connectionStatus.style.color = CONFIG.COLORS.safe;
        pulseDot.style.backgroundColor = CONFIG.COLORS.safe;
        pulseDot.style.boxShadow = `0 0 8px ${CONFIG.COLORS.safe}`;
        pulseDot.style.animationPlayState = 'running';
        logSystemMessage("Uplink to Analytical Engine secured.", "safe");
    } else {
        connectionStatus.textContent = "DISCONNECTED";
        connectionStatus.style.color = CONFIG.COLORS.danger;
        pulseDot.style.backgroundColor = CONFIG.COLORS.danger;
        pulseDot.style.boxShadow = `0 0 8px ${CONFIG.COLORS.danger}`;
        pulseDot.style.animationPlayState = 'paused';
        logSystemMessage("Uplink lost. Retrying...", "danger");
    }
}

function updateMetrics(msg) {
    const graphData = msg.graph;
    if(msg.tick !== undefined) {
        if (msg.tick > currentTick) {
             currentTick = msg.tick;
             metricTick.textContent = msg.tick;
        }
    }
    
    if(graphData && graphData.nodes) {
        const dangerCount = graphData.nodes.filter(n => n.status === 'danger').length;
        metricDanger.textContent = dangerCount;
    }

    // Process Insights
    if (msg.insights && msg.insights.length > 0) {
        // We only log if it's a new tick, else we spam it.
        if (msg.tick > currentTick - 1) {
             msg.insights.forEach(ins => {
                 logSystemMessage(ins, "insight");
             });
        }
    }

    if (msg.report) {
         showDiagnosticReport(msg.report);
    }
}

function initWebSocket() {
    socket = new WebSocket(CONFIG.WS_URL);
    socket.onopen = () => updateConnectionStatus(true);
    socket.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.type === 'init' || msg.type === 'update') {
             if (renderer) renderer.updateData(msg.graph);
             updateMetrics(msg);
        }
    };
    socket.onclose = () => {
        updateConnectionStatus(false);
        setTimeout(initWebSocket, 2000);
    };
}

async function apiCall(endpoint, method="POST", body=null) {
    const opts = { method };
    if (body) {
        opts.headers = { "Content-Type": "application/json" };
        opts.body = JSON.stringify(body);
    }
    try {
        const res = await fetch(`${CONFIG.BACKEND_URL}${endpoint}`, opts);
        return await res.json();
    } catch(err) {
        logSystemMessage(`API Error: ${err.message}`, 'danger');
    }
}

// INSPECTOR & TOOLTIPS
function handleNodeClick(node) {
    if (!node) {
        inspectorContent.className = 'inspector-empty';
        inspectorContent.innerHTML = '<p>Select a node on the grid to inspect details.</p>';
        return;
    }
    inspectorContent.className = 'inspector-filled';
    const statusText = node.status === 'safe' ? 'SAFE' : (node.status === 'warning' ? 'AT RISK' : 'CRITICAL');
    
    const typeColor = CONFIG.COLORS['type_' + node.type.toLowerCase()] || '#ffffff';
    
    inspectorContent.innerHTML = `
        <div class="ins-title">${node.name}</div>
        <div class="ins-row"><span class="ins-label">Category</span><span class="ins-val" style="color:${typeColor}">${node.type}</span></div>
        <div class="ins-row"><span class="ins-label">Population</span><span class="ins-val">${node.population.toLocaleString()}</span></div>
        <div class="ins-row"><span class="ins-label">Stability</span><span class="ins-val">${Math.round(node.health * 100)}%</span></div>
        <div class="ins-row"><span class="ins-label">Threat Level</span><span class="ins-val ${node.status}">${statusText}</span></div>
    `;
    
    // Add explanation if it exists
    if (node.failure_reason && node.status !== 'safe') {
        inspectorContent.innerHTML += `
            <div style="margin-top: 1rem; padding-top: 1rem; border-top: 1px dashed var(--border-color);">
                <div class="ins-label" style="display:block; margin-bottom: 0.5rem; color: var(--color-warning);">Diagnostic Explanation</div>
                <div style="font-size: 0.8rem; color: var(--text-dim); line-height: 1.5;">${node.failure_reason}</div>
            </div>
        `;
    }
}

function handleNodeHover(node, x, y) {
    if (node) {
        hoverTooltip.classList.remove('hidden');
        hoverTooltip.textContent = `${node.name} (${node.type})`;
        let nx = x + 15;
        let ny = y + 15;
        if(nx > window.innerWidth - 200) nx -= 200;
        hoverTooltip.style.left = nx + 'px';
        hoverTooltip.style.top = ny + 'px';
    } else {
        hoverTooltip.classList.add('hidden');
    }
}

function setupUI_Tooltips() {
    const triggers = document.querySelectorAll('.has-tooltip');
    triggers.forEach(el => {
        el.addEventListener('mouseenter', (e) => {
            uiTooltip.textContent = el.getAttribute('data-tooltip');
            uiTooltip.classList.remove('hidden');
            const rect = el.getBoundingClientRect();
            uiTooltip.style.left = rect.left + 'px';
            uiTooltip.style.top = (rect.bottom + 8) + 'px';
        });
        el.addEventListener('mouseleave', () => {
            uiTooltip.classList.add('hidden');
        });
    });
}

function showDiagnosticReport(report) {
    if(!report) return;
    document.getElementById('rep-pop').textContent = report.affected_population;
    document.getElementById('rep-vuln').textContent = report.most_vulnerable;
    document.getElementById('rep-origin').textContent = report.origin;
    document.getElementById('rep-score').textContent = report.resilience_score + '/100';
    document.getElementById('rep-chain').textContent = report.chain;
    
    reportModal.classList.remove('hidden');
}

// TUTORIAL FLOW
const tutLayer = document.getElementById('tutorial-layer');
let tutStep = 0;
async function nextTutorialStep() {
    const tutBox = document.getElementById('tut-text-box');
    const title = document.getElementById('tut-title');
    const desc = document.getElementById('tut-desc');

    if (!renderer.nodes || renderer.nodes.size === 0) return; // wait for load
    
    const keys = Array.from(renderer.nodes.keys());
    const n1 = keys[0];
    const nodeObj1 = renderer.nodes.get(n1);

    if (tutStep === 0) {
        tutLayer.classList.remove('hidden');
        title.textContent = "1. Categories & Status";
        desc.textContent = "Welcome to the Analytics Dashboard. Each circle represents an infrastructure node. The solid inner color indicates its Sector (Power, Health). The glowing outer ring represents its Threat Level (Safe, Warning, Danger).";
        renderer.setTutorialHighlights([n1], []); // highlight 1 node
        handleNodeClick(nodeObj1); // force inspect
        
        const rect = renderer.canvas.getBoundingClientRect();
        tutBox.style.left = (nodeObj1.x * rect.width + 50) + 'px';
        tutBox.style.top = (nodeObj1.y * rect.height) + 'px';
        logSystemMessage("Guided Tour initiated.", "safe");
        
    } else if (tutStep === 1) {
        title.textContent = "2. Active Propagation Paths";
        desc.textContent = "Lines represent infrastructure connections. During a crisis, failures will actively cascade along these edges, appearing as animated warnings.";
        const connectedEdges = renderer.edges.filter(e => e.source === n1 || e.target === n1).map(e => e.source + "-" + e.target);
        renderer.setTutorialHighlights([], connectedEdges);
        
    } else if (tutStep === 2) {
        title.textContent = "3. Simulating Cascades";
        desc.textContent = "Let's observe a localized failure. The dashboard will automatically calculate which type of infrastructure caused the failure, propagating mathematically across dependencies.";
        renderer.setTutorialHighlights([n1], []);
        await apiCall('/start_scenario', 'POST', { scenario: "Transport Gridlock" });
        
    } else if (tutStep === 3) {
        title.textContent = "4. Analytical Explanations";
        desc.textContent = "As failures spread, 'System Insights' (top right) will narrate exactly why nodes are vulnerable. When fully destabilized, a Diagnostic Report is generated.";
        renderer.setTutorialHighlights([], []);
        tutBox.style.left = 'auto'; tutBox.style.right = '420px';
        tutBox.style.top = '50%';
        document.getElementById('tut-next').textContent = "End Tour";
        
    } else {
        tutLayer.classList.add('hidden');
        logSystemMessage("Guided Tour concluded.", "safe");
        renderer.setTutorialHighlights([], []);
        // Reset tut step for next time
        tutStep = 0;
        document.getElementById('tut-next').textContent = "Next";
        return; // Don't increment
    }
    tutStep++;
}

// Bind Events
function bindEvents() {
    document.getElementById('btn-run-scenario').addEventListener('click', () => {
        const scenario = document.getElementById('scenario-select').value;
        logFeed.innerHTML = '';
        logSystemMessage(`Initializing Scenario: ${scenario}`, "ui");
        apiCall('/start_scenario', 'POST', { scenario });
    });

    document.getElementById('btn-close-report').addEventListener('click', () => {
        reportModal.classList.add('hidden');
    });

    document.getElementById('btn-start-tutorial').addEventListener('click', () => {
        nextTutorialStep();
    });
    
    document.getElementById('tut-next').addEventListener('click', () => {
        nextTutorialStep();
    });

    setupUI_Tooltips();
}

// Bootstrap
window.addEventListener('DOMContentLoaded', () => {
    renderer = new GraphRenderer('graph-canvas', handleNodeClick, handleNodeHover);
    initWebSocket();
    bindEvents();
});
