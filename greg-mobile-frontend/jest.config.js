const shared = { moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' }, setupFiles: ['<rootDir>/tests/setup.js'], testMatch: ['<rootDir>/tests/**/*.test.ts?(x)'] };
// Every test runs twice: once through the iOS code paths and once through Android's.
module.exports = { projects: ['ios', 'android'].map((p) => ({ preset: `jest-expo/${p}`, displayName: p, ...shared })) };
