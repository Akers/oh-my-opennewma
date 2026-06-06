// Barrel export for configuration management modules.

export {
  addPluginToOpenCodeConfig,
  detectCurrentConfig,
  parseConfig,
  parseConfigFile,
  stripJsonComments,
  writeConfig,
  writeLiteConfig,
} from './config-io';
export {
  ensureConfigDir,
  ensureRunTrackingDir,
  getConfigDir,
  getExistingConfigPath,
  getExistingLiteConfigPath,
  getLiteConfig,
  getLiteConfigJsonc,
  getRunTrackingDir,
} from './paths';
export {
  getOpenCodeVersion,
  isOpenCodeInstalled,
  isTmuxInstalled,
  resolveOpenCodePath,
} from './system';
