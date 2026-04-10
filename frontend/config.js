const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
const defaultBackend = isLocalhost ? 'http://127.0.0.1:8000' : '';

const CONFIG = {
    // During deployment, set window.BACKEND_URL in index.html or as an environment variable
    BACKEND_URL: window.BACKEND_URL || defaultBackend,
    WS_URL: window.WS_URL || (window.BACKEND_URL ? window.BACKEND_URL.replace('http', 'ws') + '/ws' : (defaultBackend + '/ws').replace('http', 'ws')),

    COLORS: {
        safe: '#00ffcc',
        warning: '#ffcc00',
        danger: '#ff003c',
        disconnected: '#555555',
        edge_idle: 'rgba(30, 58, 95, 0.6)',
        edge_active: '#ffcc00', // Changed active flow to warning color making it stand out
        bg: '#050b14',
        
        type_power: '#fde047',
        type_transport: '#60a5fa',
        type_health: '#f472b6',
        type_residential: '#4ade80',
        type_industrial: '#c084fc'
    },
    
    GRAPH: {
        nodeRadius: 10,
        nodeGlow: 15,
        edgeWidth: 1.5,
        edgeActiveWidth: 3
    }
};
