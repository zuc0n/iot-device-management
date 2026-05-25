import { describe, it, expect, beforeEach, jest } from '@jest/globals';

/**
 * Unit Tests for CommandRegistry
 * Tests command registration, retrieval, and default command sequence building
 */

interface ICommand {
  name: string;
  execute(...args: any[]): Promise<any> | any;
}

interface HandshakeConfig {
  deviceId: string;
  deviceName: string;
  protocolVersion: string;
  timeout?: number;
  retries?: number;
}

class MockHandshakeCommand implements ICommand {
  name = 'HANDSHAKE';
  config: HandshakeConfig;

  constructor(config: HandshakeConfig) {
    this.config = config;
  }

  async execute(): Promise<any> {
    return { success: true };
  }
}

class CommandRegistry {
  private commands: Map<string, ICommand> = new Map();

  registerCommand(command: ICommand): void {
    if (!command || !command.name) {
      throw new Error('Invalid command: must have a name');
    }
    this.commands.set(command.name, command);
  }

  getCommand(name: string): ICommand | undefined {
    return this.commands.get(name);
  }

  hasCommand(name: string): boolean {
    return this.commands.has(name);
  }

  createHandshakeCommand(config: HandshakeConfig): ICommand {
    if (!config.deviceId || !config.deviceName || !config.protocolVersion) {
      throw new Error('Invalid handshake config');
    }
    return new MockHandshakeCommand(config);
  }

  buildDefaultCommandSequence(config: HandshakeConfig): ICommand[] {
    const sequence: ICommand[] = [];
    
    // Always include handshake as first command
    const handshakeCmd = this.createHandshakeCommand(config);
    sequence.push(handshakeCmd);

    return sequence;
  }

  getDefaultCommandsList(): string[] {
    return ['HANDSHAKE', 'HEARTBEAT', 'STATUS_CHECK'];
  }

  getAllCommands(): ICommand[] {
    return Array.from(this.commands.values());
  }

  clearCommands(): void {
    this.commands.clear();
  }

  getCommandCount(): number {
    return this.commands.size;
  }
}

describe('CommandRegistry Unit Tests', () => {
  let registry: CommandRegistry;
  let handshakeConfig: HandshakeConfig;

  beforeEach(() => {
    registry = new CommandRegistry();
    handshakeConfig = {
      deviceId: 'device-001',
      deviceName: 'IoT Device',
      protocolVersion: '1.0',
      timeout: 5000,
      retries: 3,
    };
  });

  describe('Command Registration', () => {
    it('should register a command', () => {
      const command = new MockHandshakeCommand(handshakeConfig);
      registry.registerCommand(command);

      expect(registry.hasCommand('HANDSHAKE')).toBe(true);
    });

    it('should throw error for invalid command', () => {
      expect(() => {
        registry.registerCommand(null as any);
      }).toThrow('Invalid command: must have a name');
    });

    it('should throw error for command without name', () => {
      const invalidCommand = { execute: () => {} } as any;
      expect(() => {
        registry.registerCommand(invalidCommand);
      }).toThrow('Invalid command: must have a name');
    });

    it('should overwrite existing command with same name', () => {
      const command1 = new MockHandshakeCommand({ ...handshakeConfig, deviceName: 'Device 1' });
      const command2 = new MockHandshakeCommand({ ...handshakeConfig, deviceName: 'Device 2' });

      registry.registerCommand(command1);
      registry.registerCommand(command2);

      expect(registry.getCommandCount()).toBe(1);
      const registered = registry.getCommand('HANDSHAKE');
      expect((registered as any).config.deviceName).toBe('Device 2');
    });

    it('should register multiple different commands', () => {
      const cmd1 = new MockHandshakeCommand(handshakeConfig);
      registry.registerCommand(cmd1);

      const cmd2: ICommand = { name: 'HEARTBEAT', execute: () => ({}) };
      registry.registerCommand(cmd2);

      expect(registry.getCommandCount()).toBe(2);
      expect(registry.hasCommand('HANDSHAKE')).toBe(true);
      expect(registry.hasCommand('HEARTBEAT')).toBe(true);
    });
  });

  describe('Command Retrieval', () => {
    beforeEach(() => {
      const cmd = new MockHandshakeCommand(handshakeConfig);
      registry.registerCommand(cmd);
    });

    it('should retrieve registered command', () => {
      const command = registry.getCommand('HANDSHAKE');

      expect(command).toBeDefined();
      expect(command?.name).toBe('HANDSHAKE');
    });

    it('should return undefined for non-existent command', () => {
      const command = registry.getCommand('NON_EXISTENT');

      expect(command).toBeUndefined();
    });

    it('should check if command exists', () => {
      expect(registry.hasCommand('HANDSHAKE')).toBe(true);
      expect(registry.hasCommand('UNKNOWN')).toBe(false);
    });

    it('should get all registered commands', () => {
      const cmd2: ICommand = { name: 'STATUS', execute: () => ({}) };
      registry.registerCommand(cmd2);

      const all = registry.getAllCommands();

      expect(all).toHaveLength(2);
      expect(all.map((c) => c.name)).toEqual(expect.arrayContaining(['HANDSHAKE', 'STATUS']));
    });
  });

  describe('Handshake Command Creation', () => {
    it('should create handshake command with valid config', () => {
      const command = registry.createHandshakeCommand(handshakeConfig);

      expect(command).toBeDefined();
      expect(command.name).toBe('HANDSHAKE');
    });

    it('should throw error for missing deviceId', () => {
      const invalidConfig = { ...handshakeConfig, deviceId: '' };

      expect(() => {
        registry.createHandshakeCommand(invalidConfig);
      }).toThrow('Invalid handshake config');
    });

    it('should throw error for missing deviceName', () => {
      const invalidConfig = { ...handshakeConfig, deviceName: '' };

      expect(() => {
        registry.createHandshakeCommand(invalidConfig);
      }).toThrow('Invalid handshake config');
    });

    it('should throw error for missing protocolVersion', () => {
      const invalidConfig = { ...handshakeConfig, protocolVersion: '' };

      expect(() => {
        registry.createHandshakeCommand(invalidConfig);
      }).toThrow('Invalid handshake config');
    });

    it('should create command with optional timeout and retries', () => {
      const minimalConfig = {
        deviceId: 'device-001',
        deviceName: 'IoT Device',
        protocolVersion: '1.0',
      };

      const command = registry.createHandshakeCommand(minimalConfig);

      expect(command).toBeDefined();
    });
  });

  describe('Default Command Sequence', () => {
    it('should build default command sequence', () => {
      const sequence = registry.buildDefaultCommandSequence(handshakeConfig);

      expect(sequence).toHaveLength(1);
      expect(sequence[0].name).toBe('HANDSHAKE');
    });

    it('should include handshake as first command', () => {
      const sequence = registry.buildDefaultCommandSequence(handshakeConfig);

      expect(sequence[0].name).toBe('HANDSHAKE');
    });

    it('should validate config for sequence building', () => {
      const invalidConfig = { ...handshakeConfig, deviceId: '' };

      expect(() => {
        registry.buildDefaultCommandSequence(invalidConfig);
      }).toThrow();
    });

    it('should return new sequence each call', () => {
      const sequence1 = registry.buildDefaultCommandSequence(handshakeConfig);
      const sequence2 = registry.buildDefaultCommandSequence(handshakeConfig);

      expect(sequence1).not.toBe(sequence2);
      expect(sequence1[0]).not.toBe(sequence2[0]);
    });

    it('should create executable commands in sequence', async () => {
      const sequence = registry.buildDefaultCommandSequence(handshakeConfig);

      for (const cmd of sequence) {
        const result = await cmd.execute();
        expect(result).toBeDefined();
      }
    });
  });

  describe('Default Commands List', () => {
    it('should return list of default command names', () => {
      const defaults = registry.getDefaultCommandsList();

      expect(defaults).toBeInstanceOf(Array);
      expect(defaults).toHaveLength(3);
    });

    it('should include HANDSHAKE in defaults', () => {
      const defaults = registry.getDefaultCommandsList();

      expect(defaults).toContain('HANDSHAKE');
    });

    it('should include HEARTBEAT in defaults', () => {
      const defaults = registry.getDefaultCommandsList();

      expect(defaults).toContain('HEARTBEAT');
    });

    it('should include STATUS_CHECK in defaults', () => {
      const defaults = registry.getDefaultCommandsList();

      expect(defaults).toContain('STATUS_CHECK');
    });

    it('should return default list in consistent order', () => {
      const list1 = registry.getDefaultCommandsList();
      const list2 = registry.getDefaultCommandsList();

      expect(list1).toEqual(list2);
    });
  });

  describe('Command Management', () => {
    beforeEach(() => {
      const cmd1 = new MockHandshakeCommand(handshakeConfig);
      const cmd2: ICommand = { name: 'HEARTBEAT', execute: () => ({}) };
      registry.registerCommand(cmd1);
      registry.registerCommand(cmd2);
    });

    it('should return correct command count', () => {
      expect(registry.getCommandCount()).toBe(2);
    });

    it('should clear all commands', () => {
      registry.clearCommands();

      expect(registry.getCommandCount()).toBe(0);
      expect(registry.hasCommand('HANDSHAKE')).toBe(false);
      expect(registry.hasCommand('HEARTBEAT')).toBe(false);
    });

    it('should retrieve all commands', () => {
      const all = registry.getAllCommands();

      expect(all).toHaveLength(2);
    });

    it('should handle operations on empty registry', () => {
      registry.clearCommands();

      expect(registry.getCommand('HANDSHAKE')).toBeUndefined();
      expect(registry.hasCommand('HANDSHAKE')).toBe(false);
      expect(registry.getAllCommands()).toHaveLength(0);
    });
  });

  describe('Edge Cases', () => {
    it('should handle command with special characters in name', () => {
      const specialCommand: ICommand = {
        name: 'CMD_@#$%^&*()',
        execute: () => ({}),
      };

      registry.registerCommand(specialCommand);

      expect(registry.hasCommand('CMD_@#$%^&*()')).toBe(true);
    });

    it('should handle case-sensitive command names', () => {
      const cmd = new MockHandshakeCommand(handshakeConfig);
      registry.registerCommand(cmd);

      expect(registry.hasCommand('HANDSHAKE')).toBe(true);
      expect(registry.hasCommand('handshake')).toBe(false);
      expect(registry.hasCommand('Handshake')).toBe(false);
    });

    it('should handle rapid command registration and retrieval', () => {
      for (let i = 0; i < 100; i++) {
        const cmd: ICommand = {
          name: `CMD_${i}`,
          execute: () => ({}),
        };
        registry.registerCommand(cmd);
      }

      expect(registry.getCommandCount()).toBe(100);
      expect(registry.getCommand('CMD_50')).toBeDefined();
    });

    it('should handle config with all optional parameters', () => {
      const fullConfig = {
        deviceId: 'device-001',
        deviceName: 'IoT Device',
        protocolVersion: '1.0',
        timeout: 10000,
        retries: 5,
      };

      const command = registry.createHandshakeCommand(fullConfig);

      expect(command).toBeDefined();
    });
  });

  describe('Integration with Default Sequence', () => {
    it('should maintain command registry when building sequences', () => {
      const sequence1 = registry.buildDefaultCommandSequence(handshakeConfig);
      const sequence2 = registry.buildDefaultCommandSequence(handshakeConfig);

      expect(registry.getCommandCount()).toBe(0); // Registry should remain empty
      expect(sequence1).toHaveLength(1);
      expect(sequence2).toHaveLength(1);
    });

    it('should not pollute registry with sequence commands', () => {
      registry.registerCommand(new MockHandshakeCommand(handshakeConfig));
      const initialCount = registry.getCommandCount();

      registry.buildDefaultCommandSequence(handshakeConfig);

      expect(registry.getCommandCount()).toBe(initialCount);
    });
  });
});
