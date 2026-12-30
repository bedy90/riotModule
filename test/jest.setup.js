// jest.setup.js
// src/declaration/major/EnvVars.ts already loads .env itself (dotenv is a real
// runtime dependency), but setupFiles runs earlier than any test file's own
// imports, so this guarantees .env is loaded before NODE_ENV is forced below.
// Deliberately does not force other env vars (e.g. CacheEnabled): individual
// test files already set what they need (see riotService.test.ts).
import 'dotenv/config';

process.env.NODE_ENV = 'test';
