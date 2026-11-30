import * as migration_20261130_154713_initial from './20261130_154713_initial';

export const migrations = [
  {
    up: migration_20261130_154713_initial.up,
    down: migration_20261130_154713_initial.down,
    name: '20261130_154713_initial'
  },
];
