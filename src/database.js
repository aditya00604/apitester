const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { app } = require('electron');

class Database {
  constructor() {
    const dbPath = path.join(app.getPath('userData'), 'api-tester.db');
    this.db = new sqlite3.Database(dbPath);
    this.initializeTables();
  }

  initializeTables() {
    // Create requests history table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS request_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        method TEXT NOT NULL,
        url TEXT NOT NULL,
        headers TEXT,
        body TEXT,
        params TEXT,
        response TEXT,
        timestamp TEXT NOT NULL,
        duration INTEGER DEFAULT 0
      )
    `);

    // Create saved tests table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS saved_tests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT,
        request_data TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        tags TEXT
      )
    `);

    // Create batch test results table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS batch_results (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        batch_name TEXT NOT NULL,
        test_ids TEXT NOT NULL,
        results TEXT NOT NULL,
        created_at TEXT NOT NULL
      )
    `);
  }

  async saveRequest(requestData) {
    return new Promise((resolve, reject) => {
      const stmt = this.db.prepare(`
        INSERT INTO request_history 
        (method, url, headers, body, params, response, timestamp, duration)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);

      stmt.run([
        requestData.method,
        requestData.url,
        JSON.stringify(requestData.headers || {}),
        requestData.body || '',
        JSON.stringify(requestData.params || {}),
        JSON.stringify(requestData.response),
        requestData.timestamp,
        requestData.response?.responseTime || 0
      ], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve(this.lastID);
        }
      });

      stmt.finalize();
    });
  }

  async getRequestHistory(filters = {}) {
    return new Promise((resolve, reject) => {
      let query = 'SELECT * FROM request_history';
      const conditions = [];
      const params = [];

      if (filters.method) {
        conditions.push('method = ?');
        params.push(filters.method);
      }

      if (filters.url) {
        conditions.push('url LIKE ?');
        params.push(`%${filters.url}%`);
      }

      if (filters.dateFrom) {
        conditions.push('timestamp >= ?');
        params.push(filters.dateFrom);
      }

      if (filters.dateTo) {
        conditions.push('timestamp <= ?');
        params.push(filters.dateTo);
      }

      if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
      }

      query += ' ORDER BY timestamp DESC LIMIT ?';
      params.push(filters.limit || 100);

      this.db.all(query, params, (err, rows) => {
        if (err) {
          reject(err);
        } else {
          const history = rows.map(row => ({
            ...row,
            headers: JSON.parse(row.headers),
            params: JSON.parse(row.params),
            response: JSON.parse(row.response)
          }));
          resolve(history);
        }
      });
    });
  }

  async saveTest(testData) {
    return new Promise((resolve, reject) => {
      const now = new Date().toISOString();
      const stmt = this.db.prepare(`
        INSERT INTO saved_tests 
        (name, description, request_data, created_at, updated_at, tags)
        VALUES (?, ?, ?, ?, ?, ?)
      `);

      stmt.run([
        testData.name,
        testData.description || '',
        JSON.stringify(testData.request_data),
        now,
        now,
        JSON.stringify(testData.tags || [])
      ], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve(this.lastID);
        }
      });

      stmt.finalize();
    });
  }

  async getTests() {
    return new Promise((resolve, reject) => {
      this.db.all(
        'SELECT * FROM saved_tests ORDER BY created_at DESC',
        [],
        (err, rows) => {
          if (err) {
            reject(err);
          } else {
            const tests = rows.map(row => ({
              ...row,
              request_data: JSON.parse(row.request_data),
              tags: JSON.parse(row.tags)
            }));
            resolve(tests);
          }
        }
      );
    });
  }

  async getTest(id) {
    return new Promise((resolve, reject) => {
      this.db.get(
        'SELECT * FROM saved_tests WHERE id = ?',
        [id],
        (err, row) => {
          if (err) {
            reject(err);
          } else if (row) {
            resolve({
              ...row,
              request_data: JSON.parse(row.request_data),
              tags: JSON.parse(row.tags)
            });
          } else {
            resolve(null);
          }
        }
      );
    });
  }

  async deleteTest(id) {
    return new Promise((resolve, reject) => {
      this.db.run(
        'DELETE FROM saved_tests WHERE id = ?',
        [id],
        function(err) {
          if (err) {
            reject(err);
          } else {
            resolve(this.changes);
          }
        }
      );
    });
  }

  async saveBatchResult(batchData) {
    return new Promise((resolve, reject) => {
      const stmt = this.db.prepare(`
        INSERT INTO batch_results 
        (batch_name, test_ids, results, created_at)
        VALUES (?, ?, ?, ?)
      `);

      stmt.run([
        batchData.name,
        JSON.stringify(batchData.testIds),
        JSON.stringify(batchData.results),
        new Date().toISOString()
      ], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve(this.lastID);
        }
      });

      stmt.finalize();
    });
  }

  async getBatchResults() {
    return new Promise((resolve, reject) => {
      this.db.all(
        'SELECT * FROM batch_results ORDER BY created_at DESC',
        [],
        (err, rows) => {
          if (err) {
            reject(err);
          } else {
            const results = rows.map(row => ({
              ...row,
              test_ids: JSON.parse(row.test_ids),
              results: JSON.parse(row.results)
            }));
            resolve(results);
          }
        }
      );
    });
  }

  async deleteHistoryByIds(ids = []) {
    if (!ids.length) return 0;
    return new Promise((resolve, reject) => {
      const placeholders = ids.map(() => '?').join(',');
      this.db.run(
        `DELETE FROM request_history WHERE id IN (${placeholders})`,
        ids,
        function (err) {
          if (err) {
            reject(err);
          } else {
            resolve(this.changes);
          }
        }
      );
    });
  }

  async clearHistory() {
    return new Promise((resolve, reject) => {
      this.db.run(`DELETE FROM request_history`, [], function (err) {
        if (err) {
          reject(err);
        } else {
          resolve(this.changes);
        }
      });
    });
  }

  close() {
    this.db.close();
  }
}

module.exports = Database;
