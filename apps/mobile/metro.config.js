const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

// 1. Osserva l'intero monorepo per risolvere i pacchetti workspace (es. packages/shared)
config.watchFolders = [monorepoRoot];

// 2. Risolvi le dipendenze sia dal workspace mobile sia dalla root node_modules
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(monorepoRoot, 'node_modules'),
];

// 3. Abilita il supporto al campo "exports" dei package.json (usato da @explora/shared)
config.resolver.unstable_enablePackageExports = true;

module.exports = config;
