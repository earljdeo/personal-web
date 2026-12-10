import * as migration_20261130_154713_initial from './20261130_154713_initial';
import * as migration_20261202_054022_contact_details from './20261202_054022_contact_details';
import * as migration_20261202_163544_retire_site_settings_contact_fields from './20261202_163544_retire_site_settings_contact_fields';
import * as migration_20261202_164247_drop_retired_site_settings_columns from './20261202_164247_drop_retired_site_settings_columns';
import * as migration_20261205_060303_home_chapter_index from './20261205_060303_home_chapter_index';
import * as migration_20261210_193335_v3_homepage_fields from './20261210_193335_v3_homepage_fields';

export const migrations = [
  {
    up: migration_20261130_154713_initial.up,
    down: migration_20261130_154713_initial.down,
    name: '20261130_154713_initial',
  },
  {
    up: migration_20261202_054022_contact_details.up,
    down: migration_20261202_054022_contact_details.down,
    name: '20261202_054022_contact_details',
  },
  {
    up: migration_20261202_163544_retire_site_settings_contact_fields.up,
    down: migration_20261202_163544_retire_site_settings_contact_fields.down,
    name: '20261202_163544_retire_site_settings_contact_fields',
  },
  {
    up: migration_20261202_164247_drop_retired_site_settings_columns.up,
    down: migration_20261202_164247_drop_retired_site_settings_columns.down,
    name: '20261202_164247_drop_retired_site_settings_columns',
  },
  {
    up: migration_20261205_060303_home_chapter_index.up,
    down: migration_20261205_060303_home_chapter_index.down,
    name: '20261205_060303_home_chapter_index',
  },
  {
    up: migration_20261210_193335_v3_homepage_fields.up,
    down: migration_20261210_193335_v3_homepage_fields.down,
    name: '20261210_193335_v3_homepage_fields'
  },
];
