import type { Block } from 'payload'

import { iconField } from '../fields/shared'

/** Inline block for the homepage bio: a highlighted pill with an icon, e.g. "</> senior frontend". */
export const ChipBlock: Block = {
  slug: 'chip',
  interfaceName: 'BioChip',
  labels: { singular: 'Chip', plural: 'Chips' },
  admin: {
    // Show the chip's own words inside the editor instead of the generic "Chip" label.
    components: { Label: '/components/admin/chip-editor-label#ChipEditorLabel' },
  },
  fields: [
    {
      name: 'label',
      type: 'text',
      label: 'Words',
      required: true,
      maxLength: 40,
      admin: {
        description:
          'The highlighted words, e.g. "senior frontend". Keep it short; chips never wrap.',
      },
    },
    {
      type: 'row',
      fields: [
        // Chips are plain pills in the v3 design; the icon keeps its default, so new chips save.
        { ...iconField({ defaultValue: 'code' }), admin: { hidden: true } },
        {
          name: 'variant',
          type: 'select',
          label: 'Style',
          required: true,
          defaultValue: 'default',
          options: [
            { label: 'Default (grey)', value: 'default' },
            { label: 'Accent (orange)', value: 'accent' },
          ],
          admin: {
            description:
              'The accent fills the chip with the site’s accent colour. Use it sparingly, for the one thing you want to stand out.',
          },
        },
      ],
    },
  ],
}
