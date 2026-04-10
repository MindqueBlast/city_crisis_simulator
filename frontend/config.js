const CONFIG = {
    // Determine backend URL. If running locally, it will be localhost.
    // Ensure you provide BACKEND_URL env var during deployment in Vercel to override
    BACKEND_URL: window.BACKEND_URL || 'http://127.0.0.1:8000',
    WS_URL: window.WS_URL || 'ws://127.0.0.1:8000/ws',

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
