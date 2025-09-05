const mineflayer = require('mineflayer');

// Bot configuration
const config = {
    host: 'astro128.sdlf.fun',  // Replace with your server IP
    port: 25565,                 // Default Minecraft port
    username: 'KeepAliveBot',    // Bot's username
    password: '',                // Leave empty for offline mode
    version: false,              // Let mineflayer auto-detect the version
    auth: 'offline'              // Use 'microsoft' for premium accounts
};

// Bot settings
const settings = {
    reconnectDelay: 5000,        // 5 seconds before reconnecting
    antiAfkInterval: 300000,     // 5 minutes between anti-AFK actions
    chatResponses: true,         // Respond to chat messages
    debug: true                  // Show debug messages
};

let bot;
let reconnectAttempts = 0;
const maxReconnectAttempts = 10;

function createBot() {
    console.log('🤖 Starting Minecraft Keep-Alive Bot...');
    
    bot = mineflayer.createBot(config);
    
    // Bot connected successfully
    bot.on('spawn', () => {
        console.log('✅ Bot connected to server!');
        console.log(`📍 Position: ${bot.entity.position.x.toFixed(2)}, ${bot.entity.position.y.toFixed(2)}, ${bot.entity.position.z.toFixed(2)}`);
        reconnectAttempts = 0;
        
        // Start anti-AFK system
        startAntiAFK();
        
        // Send join message
        setTimeout(() => {
            bot.chat('🤖 Keep-Alive Bot connected! Server will stay online.');
        }, 2000);
    });
    
    // Handle chat messages
    bot.on('chat', (username, message) => {
        if (settings.debug) {
            console.log(`💬 ${username}: ${message}`);
        }
        
        // Don't respond to own messages
        if (username === bot.username) return;
        
        // Basic chat responses
        if (settings.chatResponses) {
            const lowerMessage = message.toLowerCase();
            
            if (lowerMessage.includes('bot') || lowerMessage.includes('alive')) {
                bot.chat('👋 I\'m here to keep the server running!');
            }
            
            if (lowerMessage === '!status') {
                const uptime = Math.floor(bot.time.age / 20); // Convert ticks to seconds
                bot.chat(`🕐 Server uptime: ${formatTime(uptime)}`);
            }
            
            if (lowerMessage === '!players') {
                const players = Object.keys(bot.players).filter(name => name !== bot.username);
                bot.chat(`👥 Players online: ${players.length > 0 ? players.join(', ') : 'None'}`);
            }
        }
    });
    
    // Handle disconnection
    bot.on('end', () => {
        console.log('❌ Bot disconnected from server');
        attemptReconnect();
    });
    
    // Handle errors
    bot.on('error', (err) => {
        console.error('🔴 Bot error:', err.message);
        
        if (err.message.includes('ENOTFOUND') || err.message.includes('ECONNREFUSED')) {
            console.log('🔍 Server appears to be offline or unreachable');
        }
        
        attemptReconnect();
    });
    
    // Handle kicked from server
    bot.on('kicked', (reason) => {
        console.log('👢 Bot was kicked:', reason);
        attemptReconnect();
    });
    
    // Log when other players join/leave
    bot.on('playerJoined', (player) => {
        console.log(`📥 ${player.username} joined the server`);
        if (settings.chatResponses) {
            setTimeout(() => {
                bot.chat(`Welcome ${player.username}! 👋`);
            }, 1000);
        }
    });
    
    bot.on('playerLeft', (player) => {
        console.log(`📤 ${player.username} left the server`);
    });
}

// Anti-AFK system to prevent being kicked for inactivity
function startAntiAFK() {
    setInterval(() => {
        if (!bot || bot.entity === null) return;
        
        try {
            // Perform subtle actions to stay active
            const actions = [
                () => bot.look(bot.entity.yaw + 0.1, bot.entity.pitch), // Slight head movement
                () => bot.setControlState('jump', true).then(() => 
                      setTimeout(() => bot.setControlState('jump', false), 100)), // Small jump
                () => {
                    // Move slightly forward and back
                    bot.setControlState('forward', true);
                    setTimeout(() => bot.setControlState('forward', false), 200);
                }
            ];
            
            // Execute random action
            const randomAction = actions[Math.floor(Math.random() * actions.length)];
            randomAction();
            
            if (settings.debug) {
                console.log('🏃 Anti-AFK action performed');
            }
            
        } catch (error) {
            console.error('⚠️ Anti-AFK error:', error.message);
        }
    }, settings.antiAfkInterval);
}

// Reconnection logic
function attemptReconnect() {
    if (reconnectAttempts >= maxReconnectAttempts) {
        console.log('🛑 Max reconnection attempts reached. Stopping bot.');
        return;
    }
    
    reconnectAttempts++;
    console.log(`🔄 Attempting to reconnect... (${reconnectAttempts}/${maxReconnectAttempts})`);
    
    setTimeout(() => {
        createBot();
    }, settings.reconnectDelay * reconnectAttempts); // Exponential backoff
}

// Utility function to format time
function formatTime(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
        return `${hours}h ${minutes}m ${secs}s`;
    } else if (minutes > 0) {
        return `${minutes}m ${secs}s`;
    } else {
        return `${secs}s`;
    }
}

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down bot...');
    if (bot) {
        bot.chat('🤖 Keep-Alive Bot going offline. Goodbye!');
        bot.quit();
    }
    process.exit(0);
});

// Start the bot
createBot();

console.log(`
🎮 Minecraft Keep-Alive Bot
============================
Server: ${config.host}:${config.port}
Username: ${config.username}
Anti-AFK: Every ${settings.antiAfkInterval/1000} seconds
Chat Commands: !status, !players

Press Ctrl+C to stop the bot
============================
`);