module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  rootDir: '.',
  testMatch: ['<rootDir>/WEEK 12/**/*.spec.ts'],
  collectCoverageFrom: ['WEEK 12/bookings/bookings.service.ts'],
  coverageDirectory: './coverage',
};
