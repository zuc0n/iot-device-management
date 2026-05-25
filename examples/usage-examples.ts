/**
 * Example Usage of Handshake Feature
 * Demonstrates how to initialize and use the IoT Device Manager with handshake
 */

import { IoTDeviceManager } from './IoTDeviceManager';
import { IAppConfig } from './config/ConfigManager';

// Example 1: Basic usage with default configuration
async function basicUsage() {
  const config: IAppConfig = {
    websocket: {
      url: 'ws://localhost:8080',
      reconnectAttempts: 5,
      reconnectDelay: 1000,
    },
    handshake: {
      clientId: 'iot-device-001',
      capabilities: ['messaging', 'logging', 'telemetry'],
      metadata: {
        version: '1.0.0',
        platform: 'web',
      },
    },
    features: {
      enableAutoHandshake: true,
      enableLogging: true,
      logLevel: 'info',
    },
  };

  const manager = new IoTDeviceManager(config);

  try {
    // Connect - this automatically sends handshake
    await manager.connect();
    console.log('Connected to server');

    // Wait for handshake to complete
    let attempts = 0;
    while (!manager.isHandshakeComplete() && attempts < 10) {
      await new Promise((r) => setTimeout(r, 500));
      attempts++;
    }

    if (manager.isHandshakeComplete()) {
      console.log('✓ Handshake completed successfully');
    } else {
      console.log('⚠ Handshake not completed within timeout');
    }

    // Get logs to verify handshake was logged
    const logs = manager.getLogs();
    console.log(`Total logs: ${logs.length}`);
    const handshakeLogs = logs.filter((l) => l.category === 'Handshake');
    console.log(`Handshake logs: ${handshakeLogs.length}`);
  } catch (error) {
    console.error('Connection failed:', error);
  }
}

// Example 2: Dynamic configuration updates
async function dynamicConfigUsage() {
  const config: IAppConfig = {
    websocket: {
      url: 'ws://localhost:8080',
    },
    handshake: {
      clientId: 'initial-client-id',
    },
    features: {
      enableAutoHandshake: true,
      enableLogging: true,
    },
  };

  const manager = new IoTDeviceManager(config);

  try {
    // Update handshake configuration dynamically
    manager.updateHandshakeConfig({
      clientId: 'updated-client-id',
      token: 'my-auth-token',
      capabilities: ['messaging', 'commands'],
    });

    await manager.connect();
    console.log('Connected with updated config');
  } catch (error) {
    console.error('Connection failed:', error);
  }
}

// Example 3: Accessing logs from UI
async function logsUIUsage() {
  const config: IAppConfig = {
    websocket: {
      url: 'ws://localhost:8080',
    },
    handshake: {
      clientId: 'iot-device-001',
    },
    features: {
      enableLogging: true,
      logLevel: 'debug',
    },
  };

  const manager = new IoTDeviceManager(config);
  const logger = manager.getLogger();

  // Subscribe to log events
  const unsubscribe = logger.onLog((log) => {
    console.log(`[${log.formattedTime}] ${log.level.toUpperCase()} - ${log.category}: ${log.message}`);
    if (log.data) {
      console.log('Data:', JSON.stringify(log.data, null, 2));
    }
  });

  try {
    await manager.connect();
    // Logs will be displayed in real-time as they're generated
  } catch (error) {
    console.error('Connection failed:', error);
  } finally {
    unsubscribe();
  }
}

// Example 4: Using Command Registry
async function commandRegistryUsage() {
  const config: IAppConfig = {
    websocket: {
      url: 'ws://localhost:8080',
    },
    handshake: {
      clientId: 'iot-device-001',
    },
  };

  const manager = new IoTDeviceManager(config);
  const registry = manager.getCommandRegistry();

  // Create different command types
  const handshakeCmd = registry.createHandshake({
    clientId: 'device-001',
    capabilities: ['messaging'],
  });

  const subscribeCmd = registry.createSubscribe('sensor/temperature', { qos: 1 });
  const pingCmd = registry.createPing();

  // Convert to JSON
  console.log('Handshake JSON:', handshakeCmd.toJSON());
  console.log('Subscribe JSON:', subscribeCmd.toJSON());
  console.log('Ping JSON:', pingCmd.toJSON());

  try {
    await manager.connect();
    // Send additional commands after connection
    manager.sendCommand('Subscribe', { topic: 'sensor/humidity' });
  } catch (error) {
    console.error('Connection failed:', error);
  }
}

// Example 5: Log export for debugging
async function exportLogsUsage() {
  const config: IAppConfig = {
    websocket: {
      url: 'ws://localhost:8080',
    },
    handshake: {
      clientId: 'iot-device-001',
    },
  };

  const manager = new IoTDeviceManager(config);

  try {
    await manager.connect();

    // Wait a bit for some logs to accumulate
    await new Promise((r) => setTimeout(r, 2000));

    // Export logs
    const jsonLogs = manager.exportLogs('json');
    const csvLogs = manager.exportLogs('csv');

    console.log('JSON Export:');
    console.log(jsonLogs);
    console.log('\nCSV Export:');
    console.log(csvLogs);
  } catch (error) {
    console.error('Connection failed:', error);
  } finally {
    manager.disconnect();
  }
}

// Example 6: Error handling and reconnection
async function errorHandlingUsage() {
  const config: IAppConfig = {
    websocket: {
      url: 'ws://invalid-url', // This will fail
      reconnectAttempts: 3,
      reconnectDelay: 500,
    },
    handshake: {
      clientId: 'iot-device-001',
    },
    features: {
      logLevel: 'warn',
    },
  };

  const manager = new IoTDeviceManager(config);
  const logger = manager.getLogger();

  logger.onLog((log) => {
    if (log.level === 'warn' || log.level === 'error') {
      console.log(`[${log.category}] ${log.message}`);
    }
  });

  try {
    await manager.connect();
  } catch (error) {
    console.log('Connection failed as expected for invalid URL');
  }
}

export { basicUsage, dynamicConfigUsage, logsUIUsage, commandRegistryUsage, exportLogsUsage, errorHandlingUsage };
