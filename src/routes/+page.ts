// The site's root is the table (PROMPTS.md, prompt 93): the lobby that stood here only led to it. The address's
// query goes along, so `/?new=1` or `/?gameId=…` still mean what they mean at the table.
import { redirect } from '@sveltejs/kit';
import { base } from '$app/paths';
import type { PageLoad } from './$types';

export const load: PageLoad = ({ url }) => {
  redirect(307, `${base}/table/${url.search}`);
};
