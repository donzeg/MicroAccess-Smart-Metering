import { defineParams } from '@sveltejs/kit/params';
import { isInformationSection } from '../../web/src/lib/product/identity.ts';

export const params = defineParams({
  information: (value) => isInformationSection(value) ? value : undefined
});
