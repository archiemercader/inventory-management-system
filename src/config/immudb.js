const ImmudbClient = require('immudb-node').default;

class ImmuDBConnection {
  constructor() {
    this.client = null;
    this.isConnected = false;
  }

  async connect() {
    try {
      this.client = new ImmudbClient({
        host: process.env.IMMUDB_HOST || 'localhost',
        port: process.env.IMMUDB_PORT || 3322,
      });

      const loginResult = await this.client.login({
        user: process.env.IMMUDB_USER || 'immudb',
        password: process.env.IMMUDB_PASSWORD || 'immudb',
      });

      console.log('Logged in to ImmuDB');

      // Use defaultdb initially, then create/switch to inventory database
      const databaseName = 'defaultdb';

      try {
        // First use the default database
        await this.client.useDatabase({ databaseName });
        console.log(`Using database: ${databaseName}`);
      } catch (error) {
        console.error('Error using default database:', error.message);
      }

      this.isConnected = true;
      return this.client;
    } catch (error) {
      console.error('ImmuDB connection error:', error);
      throw error;
    }
  }

  async close() {
    if (this.client && this.isConnected) {
      await this.client.logout();
      this.isConnected = false;
    }
  }

  getClient() {
    if (!this.isConnected) {
      throw new Error('ImmuDB client not connected');
    }
    return this.client;
  }

  // Verified set operation
  async verifiedSet(key, value) {
    try {
      const result = await this.client.verifiedSet({
        key,
        value: JSON.stringify(value)
      });
      return result;
    } catch (error) {
      console.error('Verified set error:', error);
      throw error;
    }
  }

  // Verified get operation
  async verifiedGet(key) {
    try {
      const result = await this.client.verifiedGet({ key });
      return {
        value: JSON.parse(result.value),
        verified: result.verified,
        id: result.id,
        key: result.key,
        tx: result.tx
      };
    } catch (error) {
      if (error.message && error.message.includes('key not found')) {
        return null;
      }
      console.error('Verified get error:', error);
      throw error;
    }
  }

  // Get with verification
  async get(key) {
    try {
      const result = await this.client.get({ key });
      return JSON.parse(result.value);
    } catch (error) {
      if (error.message && error.message.includes('key not found')) {
        return null;
      }
      throw error;
    }
  }

  // Set without verification (faster for non-critical data)
  async set(key, value) {
    try {
      const result = await this.client.set({
        key,
        value: JSON.stringify(value)
      });
      return result;
    } catch (error) {
      console.error('Set error:', error);
      throw error;
    }
  }

  // Get history of a key
  async history(key) {
    try {
      const result = await this.client.history({ key });
      return result.map(item => ({
        ...item,
        value: JSON.parse(item.value)
      }));
    } catch (error) {
      console.error('History error:', error);
      throw error;
    }
  }

  // Scan keys with prefix
  async scan(prefix, limit = 100) {
    try {
      const result = await this.client.scan({
        prefix,
        limit
      });
      return result.map(item => ({
        key: item.key,
        value: JSON.parse(item.value),
        tx: item.tx
      }));
    } catch (error) {
      console.error('Scan error:', error);
      throw error;
    }
  }

  // Verify transaction by ID
  async verifyTx(txId) {
    try {
      const result = await this.client.verifiedGetAt({
        key: txId.toString(),
        atTx: txId
      });
      return result;
    } catch (error) {
      console.error('Verify transaction error:', error);
      throw error;
    }
  }
}

module.exports = new ImmuDBConnection();
